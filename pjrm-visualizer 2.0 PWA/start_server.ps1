# =====================================================
# PJRM Visualizer — Pelayan Web Tempatan
# Membolehkan capaian dari Android (WiFi yang sama)
# =====================================================
#
# CARA GUNA:
#   1. Jalankan skrip ini (klik kanan > Run with PowerShell)
#   2. Buka browser Android anda, taip URL yang terpapar
#   3. Pastikan PC & Android dalam WiFi yang SAMA
# =====================================================

$Port = 8080
$Root = $PSScriptRoot

Write-Host ""
Write-Host "=============================================" -ForegroundColor Cyan
Write-Host "   PJRM Visualizer - Pelayan Web Tempatan   " -ForegroundColor Cyan  
Write-Host "=============================================" -ForegroundColor Cyan
Write-Host ""

# Dapatkan IP tempatan
$IP = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object {
    $_.InterfaceAlias -notlike "*Loopback*" -and
    $_.InterfaceAlias -notlike "*Bluetooth*" -and
    $_.IPAddress -notlike "169.*"
} | Select-Object -First 1).IPAddress

if (-not $IP) {
    $IP = "127.0.0.1"
    Write-Host "[AMARAN] Tidak dapat mengesan IP rangkaian. Guna mod localhost sahaja." -ForegroundColor Yellow
}

Write-Host "  Status    : AKTIF" -ForegroundColor Green
Write-Host "  Port      : $Port" -ForegroundColor White
Write-Host ""
Write-Host "  Akses dari PC      : http://localhost:$Port" -ForegroundColor Yellow
Write-Host "  Akses dari Android : http://${IP}:$Port" -ForegroundColor Green
Write-Host ""
Write-Host "  [PENTING] Pastikan PC & Android dalam WiFi yang sama!" -ForegroundColor Magenta
Write-Host ""
Write-Host "  Tekan Ctrl+C untuk hentikan pelayan." -ForegroundColor Gray
Write-Host "=============================================" -ForegroundColor Cyan
Write-Host ""

# Buka browser PC secara automatik
Start-Process "http://localhost:$Port"

# Mulakan pelayan HTTP
$Listener = [System.Net.HttpListener]::new()
$Listener.Prefixes.Add("http://+:$Port/")

try {
    $Listener.Start()
    Write-Host "[$(Get-Date -Format 'HH:mm:ss')] Pelayan berjalan... Menunggu permintaan." -ForegroundColor DarkGray
    Write-Host ""

    while ($Listener.IsListening) {
        $Context = $Listener.GetContext()
        $Request  = $Context.Request
        $Response = $Context.Response

        # Bina laluan fail
        $RelPath = $Request.Url.LocalPath.TrimStart('/')
        if ($RelPath -eq "" -or $RelPath -eq "/") { $RelPath = "index.html" }
        $FilePath = Join-Path $Root $RelPath

        # Tentukan Content-Type
        $Ext = [System.IO.Path]::GetExtension($FilePath).ToLower()
        $ContentType = switch ($Ext) {
            ".html" { "text/html; charset=utf-8" }
            ".css"  { "text/css; charset=utf-8" }
            ".js"   { "application/javascript; charset=utf-8" }
            ".json" { "application/json; charset=utf-8" }
            ".png"  { "image/png" }
            ".jpg"  { "image/jpeg" }
            ".ico"  { "image/x-icon" }
            ".svg"  { "image/svg+xml" }
            default { "text/plain; charset=utf-8" }
        }

        if (Test-Path $FilePath -PathType Leaf) {
            $Content = [System.IO.File]::ReadAllBytes($FilePath)
            $Response.ContentType   = $ContentType
            $Response.ContentLength64 = $Content.Length
            # Header CORS untuk keselamatan
            $Response.Headers.Add("Cache-Control", "no-cache")
            $Response.OutputStream.Write($Content, 0, $Content.Length)
            Write-Host "[$(Get-Date -Format 'HH:mm:ss')] 200  $($Request.Url.LocalPath)" -ForegroundColor DarkGreen
        } else {
            $NotFound = [System.Text.Encoding]::UTF8.GetBytes("404 - Fail tidak dijumpai: $RelPath")
            $Response.StatusCode    = 404
            $Response.ContentType   = "text/plain; charset=utf-8"
            $Response.ContentLength64 = $NotFound.Length
            $Response.OutputStream.Write($NotFound, 0, $NotFound.Length)
            Write-Host "[$(Get-Date -Format 'HH:mm:ss')] 404  $($Request.Url.LocalPath)" -ForegroundColor DarkRed
        }

        $Response.OutputStream.Close()
    }
}
catch [System.Net.HttpListenerException] {
    Write-Host ""
    Write-Host "[INFO] Port $Port mungkin sudah digunakan. Cuba port lain atau tutup aplikasi lain." -ForegroundColor Yellow
}
finally {
    if ($Listener.IsListening) { $Listener.Stop() }
    Write-Host ""
    Write-Host "[$(Get-Date -Format 'HH:mm:ss')] Pelayan dihentikan." -ForegroundColor Gray
}
