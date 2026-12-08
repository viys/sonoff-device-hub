# Validate the separately installed schedule panel in a disposable HA container.
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Join-Path $PSScriptRoot '../..')
$name = 'sonoff-hub-r4-independent'
$phase = 'r4-independent'
$port = '18135'
$image = 'ghcr.io/home-assistant/home-assistant@sha256:6785d1eca68747a524c156faae1b139ed415c07357386ae6fe17291986e59e82'
$output = 'build/v0.8'
$stage = "$output/r4-stage/$([guid]::NewGuid().ToString('N'))"

$existing = docker ps -a --filter "name=^/$name$" --format '{{.Names}}'
if ($LASTEXITCODE -ne 0 -or $existing) { throw 'R4 test container name is already in use' }
$volume = docker volume ls --filter "name=^$name$" --format '{{.Name}}'
if ($LASTEXITCODE -ne 0 -or $volume) { throw 'R4 test volume name is already in use' }

New-Item -ItemType Directory -Force "$stage/custom_components/standalone_zbl_panel_fixture", "$stage/r4-assets", "$stage/r4-hub" | Out-Null
python ../sonoff-device-hub-extensions/tests/build_standalone_zbl_panel_fixtures.py "$stage/r4-assets"
if ($LASTEXITCODE -ne 0) { throw 'Standalone package build failed' }
$pins = Get-Content -Raw "$stage/r4-assets/local-pins.json" | ConvertFrom-Json
$baseline = "$stage/r4-assets/$($pins.'0.1.0'.filename)"
if ((Get-FileHash -LiteralPath $baseline).Hash -ne $pins.'0.1.0'.sha256) { throw 'Baseline ZIP mismatch' }
Expand-Archive -LiteralPath $baseline -DestinationPath $stage
if (-not (Test-Path -LiteralPath "$stage/custom_components/sonoff_zbl_schedule/manifest.json")) {
    throw 'Standalone ZIP did not install into the HA custom_components layout'
}
Copy-Item tests/ha/fixtures/standalone_zbl_panel_fixture/__init__.py,tests/ha/fixtures/standalone_zbl_panel_fixture/manifest.json "$stage/custom_components/standalone_zbl_panel_fixture"
Copy-Item tests/ha/fixtures/standalone_zbl_panel_fixture/install.py "$stage/r4-assets"
$testSource = [IO.File]::ReadAllText((Resolve-Path '../sonoff-device-hub-extensions/tests/test_zbl_zha_transport.py'))
[IO.File]::WriteAllText((Join-Path $PWD "$stage/custom_components/standalone_zbl_panel_fixture/synthetic.py"),
    $testSource.Replace('extensions.sonoff_zbl_schedule', 'custom_components.sonoff_zbl_schedule'))
$hubVersion = (Get-Content -Raw custom_components/sonoff_device_hub/manifest.json | ConvertFrom-Json).version
python scripts/package_marketplace.py $hubVersion --output "$stage/hub-under-test"
if ($LASTEXITCODE -ne 0) { throw 'Local Hub build failed' }
Expand-Archive -LiteralPath "$stage/hub-under-test/$hubVersion/sonoff_device_hub.zip" -DestinationPath "$stage/r4-hub/sonoff_device_hub"
[IO.File]::WriteAllLines((Join-Path $PWD "$stage/configuration.yaml"), [string[]]@('frontend:', 'config:', 'standalone_zbl_panel_fixture: {}'))

docker create --pull never --name $name --label "sonoff.hub.phase=$phase" --dns 127.0.0.1 --publish "127.0.0.1:${port}:8123" --mount "type=volume,source=$name,target=/config" -e PYTHONDONTWRITEBYTECODE=1 $image
if ($LASTEXITCODE -ne 0) { throw 'Could not create R4 test container' }
try {
    foreach ($item in @('custom_components', 'r4-assets', 'r4-hub', 'configuration.yaml')) {
        docker cp "$stage/$item" "${name}:/config/$item"
        if ($LASTEXITCODE -ne 0) { throw "Could not stage $item" }
    }
    docker start $name
    if ($LASTEXITCODE -ne 0) { throw 'Could not start R4 test HA' }
    node tests/ha/standalone-zbl-panel.mjs 2>&1 | Tee-Object "$output/r4-independent-ha.log"
    $testCode = $LASTEXITCODE
} finally {
    docker logs $name 2>&1 | Out-File "$output/r4-independent-service.log" -Encoding utf8
    $owned = (docker inspect --type container $name | ConvertFrom-Json)[0]
    if ($LASTEXITCODE -ne 0 -or $owned.Name -ne "/$name" -or $owned.Config.Image -ne $image -or
        $owned.Config.Labels.'sonoff.hub.phase' -ne $phase -or $owned.Mounts.Count -ne 1 -or
        $owned.Mounts[0].Name -ne $name -or $owned.Mounts[0].Destination -ne '/config' -or
        $owned.HostConfig.PortBindings.'8123/tcp'[0].HostPort -ne $port -or
        $owned.HostConfig.PortBindings.'8123/tcp'[0].HostIp -ne '127.0.0.1') { throw 'R4 cleanup container ownership check failed' }
    docker rm --force $name | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Could not clean up R4 test container' }
    docker volume rm $name | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Could not clean up R4 test volume' }
}
exit $testCode
