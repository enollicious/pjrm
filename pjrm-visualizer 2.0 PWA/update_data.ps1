# Skrip Kemas Kini Data PJRM (KPDN)
# Menghubungi pjrm.kpdn.gov.my untuk memuat turun data program terkini dan menyimpan sebagai data.js

$PSScriptRoot = Split-Path -Parent -Path $MyInvocation.MyCommand.Definition
if ([string]::IsNullOrEmpty($PSScriptRoot)) { $PSScriptRoot = "." }
$dataPath = Join-Path $PSScriptRoot "data.js"

Write-Output "=================================================="
Write-Output "Memulakan proses kemas kini data Jualan Rahmah..."
Write-Output "=================================================="
Write-Output "Menyambung ke laman utama https://pjrm.kpdn.gov.my ..."

try {
    $url = "https://pjrm.kpdn.gov.my"
    $response = Invoke-WebRequest -Uri $url -SessionVariable sess -UserAgent "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"

    $html = $response.Content
    $csrfToken = ""
    if ($html -match 'csrf_token&quot;:&quot;([^&]+)&quot;') {
        $csrfToken = $Matches[1]
        Write-Output "Token CSRF diperoleh: $csrfToken"
    } else {
        Write-Output "[RALAT] Token CSRF tidak dijumpai di laman utama!"
        Exit 1
    }

    $postUrl = "https://pjrm.kpdn.gov.my/landing/program-list"
    $headers = @{
        "Content-Type" = "application/json"
        "Accept" = "application/json"
        "X-CSRF-TOKEN" = $csrfToken
    }
    # Page size 3000 untuk menampung semua data aktif
    $body = '{"page":1,"pageSize":3000}'

    Write-Output "Mengirim permintaan API ke landing/program-list..."
    $postResponse = Invoke-WebRequest -Uri $postUrl -WebSession $sess -Method Post -Headers $headers -Body $body -UserAgent "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"

    # Menyimpan data dalam format JS (global variable untuk elakkan sekatan CORS fail lokal)
    $jsContent = "window.pjrmData = " + $postResponse.Content + ";"
    [System.IO.File]::WriteAllText($dataPath, $jsContent, [System.Text.Encoding]::UTF8)
    
    # Memaparkan status ringkas
    $json = $postResponse.Content | ConvertFrom-Json
    Write-Output "=================================================="
    Write-Output "BERJAYA: Data Jualan Rahmah berjaya dimuat turun!"
    Write-Output "Jumlah lokasi diperoleh: $($json.list.total)"
    Write-Output "Disimpan di: $dataPath"
    Write-Output "=================================================="
} catch {
    Write-Output "[RALAT] Gagal mengemas kini data:"
    Write-Output $_.Exception.Message
    if ($_.ErrorDetails) {
        Write-Output $_.ErrorDetails.Message
    }
    Write-Output "=================================================="
}
