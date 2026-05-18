$ErrorActionPreference = "Stop"

Set-Location "$PSScriptRoot\..\backend"

& "C:\Users\user\AppData\Local\Programs\Python\Python314\python.exe" -m uvicorn app.main:app --host 0.0.0.0 --port 8100 --reload
