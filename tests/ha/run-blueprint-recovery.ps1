# Test C2 recovery or the reviewed blueprint migration in separate loopback fixtures.
param([switch]$RealBlueprint)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Join-Path $PSScriptRoot '../..')
$scenario = if ($RealBlueprint) { 'migration' } else { 'crash' }
$name = "sonoff-hub-c2-$scenario-20261203"
$phase = "p0-c2-$scenario"
$port = if ($RealBlueprint) { 18132 } else { 18131 }
$image = 'ghcr.io/home-assistant/home-assistant@sha256:6785d1eca68747a524c156faae1b139ed415c07357386ae6fe17291986e59e82'
$stage = "build/p0-c2/$scenario-sandbox/$([guid]::NewGuid().ToString('N'))"
New-Item -ItemType Directory -Force "$stage/custom_components/blueprint_lifecycle_fixture", "$stage/c2-fixtures" | Out-Null
Copy-Item tests/ha/fixtures/blueprint_lifecycle_fixture/*.py, tests/ha/fixtures/blueprint_lifecycle_fixture/*.json "$stage/custom_components/blueprint_lifecycle_fixture"
$fixtures = '../sonoff-device-hub-extensions/tests/fixtures'
$blueprints = if ($RealBlueprint) { 'build/p0-c2/real-blueprint' } else { "$fixtures/blueprints" }
Copy-Item "$blueprints/v1.yaml","$blueprints/v2.yaml" "$stage/c2-fixtures"
if ($RealBlueprint) {
    $hash1 = (Get-FileHash "$stage/c2-fixtures/v1.yaml").Hash
    $hash2 = (Get-FileHash "$stage/c2-fixtures/v2.yaml").Hash
    if ($hash1 -ne '5f6adfee8baf64a1619a5d1ad73eccf50c832671ea42409a0cb18f845a812363' -or
        $hash2 -ne 'cbb19036f6ba92d3e1098a1b4290b16df4abd422c44ff4297dd61f47d055211e') {
        throw 'Real blueprint files do not match the two pinned Git blobs'
    }
    New-Item -ItemType Directory -Force "$stage/blueprints/automation/sonoff" | Out-Null
    Copy-Item "$stage/c2-fixtures/v1.yaml" "$stage/blueprints/automation/sonoff/remote_temperature_link_trv_zbl.yaml"
    [IO.File]::WriteAllText((Join-Path $PWD "$stage/c2-fixtures/real.txt"), 'local migration')
}
Copy-Item "$fixtures/registry/v1.json" "$stage/c2-fixtures/catalog-v1.json"
Copy-Item "$fixtures/registry/v2.json" "$stage/c2-fixtures/catalog-v2.json"
[IO.File]::WriteAllText((Join-Path $PWD "$stage/c2-fixtures/mode.txt"), 'v1')
[IO.File]::WriteAllText((Join-Path $PWD "$stage/automations.yaml"), '[]')
[IO.File]::WriteAllLines((Join-Path $PWD "$stage/configuration.yaml"), [string[]]@(
    'frontend:', 'config:', 'automation: !include automations.yaml', 'blueprint_lifecycle_fixture: {}'
))
$hubVersion = (Get-Content custom_components/sonoff_device_hub/manifest.json -Raw | ConvertFrom-Json).version
$hubOutput = "build/p0-c2/$scenario-hub-under-test"
python scripts/package_marketplace.py $hubVersion --output $hubOutput
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Expand-Archive -LiteralPath "$hubOutput/$hubVersion/sonoff_device_hub.zip" -DestinationPath "$stage/custom_components/sonoff_device_hub"
$container = docker ps -a --filter "name=^/$name$" --format '{{.Names}}'
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$volume = docker volume ls --filter "name=^$name$" --format '{{.Name}}'
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
if ($container -or $volume) { throw "C2 crash fixture target already exists: $name" }
docker create --pull never --name $name --label "sonoff.hub.phase=$phase" --dns 127.0.0.1 --publish "127.0.0.1:${port}:8123" --mount "type=volume,source=$name,target=/config" -e PYTHONDONTWRITEBYTECODE=1 $image
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
try {
    $entries = @('custom_components', 'c2-fixtures', 'configuration.yaml', 'automations.yaml')
    if ($RealBlueprint) { $entries += 'blueprints' }
    foreach ($entry in $entries) {
        docker cp "$stage/$entry" "${name}:/config/$entry"
        if ($LASTEXITCODE -ne 0) { throw "Could not stage $entry" }
    }
    docker start $name
    if ($LASTEXITCODE -ne 0) { throw 'Unable to start the C2 crash fixture' }
    $test = if ($RealBlueprint) { 'tests/ha/blueprint-reference-migration.mjs' } else { 'tests/ha/blueprint-crash-recovery.mjs' }
    node $test 2>&1 | Tee-Object "build/p0-c2/ha-c2-$scenario.log"
    $testCode = $LASTEXITCODE
} finally {
    docker logs $name 2>&1 | Out-File "build/p0-c2/ha-$scenario-service.log" -Encoding utf8
    $owned = docker inspect --type container $name | ConvertFrom-Json
    if ($LASTEXITCODE -ne 0 -or $owned.Name -ne "/$name" -or $owned.Config.Image -ne $image -or
        $owned.Config.Labels.'sonoff.hub.phase' -ne $phase -or $owned.Mounts.Count -ne 1 -or
        $owned.Mounts[0].Name -ne $name -or $owned.Mounts[0].Destination -ne '/config' -or
        $owned.HostConfig.PortBindings.'8123/tcp'[0].HostIp -ne '127.0.0.1' -or
        $owned.HostConfig.PortBindings.'8123/tcp'[0].HostPort -ne "$port") {
        throw 'Unable to verify ownership of the C2 crash cleanup target'
    }
    docker rm --force $name
    if ($LASTEXITCODE -ne 0) { throw 'Unable to remove the C2 crash test container' }
    docker volume rm $name
    if ($LASTEXITCODE -ne 0) { throw 'Unable to remove the C2 crash test volume' }
}
exit $testCode
