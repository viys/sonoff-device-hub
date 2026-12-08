# Reproduce the native C4 workflow with an isolated loopback HA and a synthetic radio.
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Join-Path $PSScriptRoot '../..')
$name='sonoff-hub-c4-20261203'
$image='ghcr.io/home-assistant/home-assistant@sha256:6785d1eca68747a524c156faae1b139ed415c07357386ae6fe17291986e59e82'
$stage="build/p0-c4/ha-sandbox/$([guid]::NewGuid().ToString('N'))"
New-Item -ItemType Directory -Force "$stage/custom_components/managed_zbl_panel_fixture","$stage/c4-fixtures" | Out-Null
$hubVersion = (Get-Content custom_components/sonoff_device_hub/manifest.json -Raw | ConvertFrom-Json).version
$hubOutput = 'build/p0-c4/hub-under-test'
python scripts/package_marketplace.py $hubVersion --output $hubOutput
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Expand-Archive -LiteralPath "$hubOutput/$hubVersion/sonoff_device_hub.zip" -DestinationPath "$stage/custom_components/sonoff_device_hub" -Force
Copy-Item tests/ha/fixtures/managed_zbl_panel_fixture/__init__.py,tests/ha/fixtures/managed_zbl_panel_fixture/manifest.json "$stage/custom_components/managed_zbl_panel_fixture"
Copy-Item ../sonoff-device-hub-extensions/tests/test_zbl_zha_transport.py "$stage/custom_components/managed_zbl_panel_fixture/synthetic.py"
$packages='build/p0-c4/candidate-packages'
python ../sonoff-device-hub-extensions/tests/build_managed_zbl_panel_fixtures.py $packages
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Copy-Item "$packages/*.zip","$packages/fixture-pins.json" "$stage/c4-fixtures"
[IO.File]::WriteAllLines((Join-Path $PWD "$stage/configuration.yaml"), [string[]]@('frontend:','config:','managed_zbl_panel_fixture: {}'))
$existing = docker ps -a --filter "name=^/$name$" --format '{{.Names}}'
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
if ($existing -eq $name) {
 $old=docker inspect $name | ConvertFrom-Json
 if ($old.Name -ne "/$name" -or $old.Config.Labels.'sonoff.hub.phase' -ne 'p0-c4' -or $old.Mounts.Count -ne 1 -or $old.Mounts[0].Name -ne $name -or $old.Mounts[0].Destination -ne '/config' -or $old.Config.Image -ne $image -or $old.HostConfig.PortBindings.'8123/tcp'[0].HostPort -ne '18129' -or $old.HostConfig.PortBindings.'8123/tcp'[0].HostIp -ne '127.0.0.1') { throw 'Wrong C4 target' }
 if (Test-Path build/p0-c4/ha-c4-package.log) { Copy-Item build/p0-c4/ha-c4-package.log "build/p0-c4/ha-package-attempt-$(Get-Date -Format HHmmss).log" }
 docker rm --force $name
 if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
 docker volume rm $name
 if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
docker create --pull never --name $name --label sonoff.hub.phase=p0-c4 --dns 127.0.0.1 --publish 127.0.0.1:18129:8123 --mount "type=volume,source=$name,target=/config" -e PYTHONPATH=/config -e PYTHONDONTWRITEBYTECODE=1 $image
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
try {
 foreach ($entry in @('custom_components','c4-fixtures','configuration.yaml')) {
  docker cp "$stage/$entry" "${name}:/config/$entry"
  if ($LASTEXITCODE -ne 0) { throw "Could not stage $entry" }
 }
 docker start $name
 if ($LASTEXITCODE -ne 0) { throw 'Unable to start the C4 HA fixture' }
 node tests/ha/managed-zbl-panel.mjs 2>&1 | Tee-Object build/p0-c4/ha-c4-package.log
 $testCode = $LASTEXITCODE
} finally {
 docker logs $name 2>&1 | Out-File build/p0-c4/ha-package-service.log -Encoding utf8
 $owned = docker inspect --type container $name | ConvertFrom-Json
 if ($LASTEXITCODE -ne 0 -or $owned.Name -ne "/$name" -or $owned.Config.Image -ne $image -or
     $owned.Config.Labels.'sonoff.hub.phase' -ne 'p0-c4' -or $owned.Mounts.Count -ne 1 -or
     $owned.Mounts[0].Name -ne $name -or $owned.Mounts[0].Destination -ne '/config' -or
     $owned.HostConfig.PortBindings.'8123/tcp'[0].HostPort -ne '18129' -or
     $owned.HostConfig.PortBindings.'8123/tcp'[0].HostIp -ne '127.0.0.1') {
  throw 'Unable to verify ownership of the C4 cleanup target'
 }
 docker rm --force $name
 if ($LASTEXITCODE -ne 0) { throw 'Unable to remove the C4 test container' }
 docker volume rm $name
 if ($LASTEXITCODE -ne 0) { throw 'Unable to remove the C4 test volume' }
}
exit $testCode
