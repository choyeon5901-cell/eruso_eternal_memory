$ErrorActionPreference = "Stop"

Set-Location "$PSScriptRoot\..\frontend"

$env:HOST = "0.0.0.0"
$env:PORT = "3100"

npm start
