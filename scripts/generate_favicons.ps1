Add-Type -AssemblyName System.Drawing

$srcIconPath = 'C:/Users/EikoMotsu/.gemini/antigravity/brain/fe15eca1-c7d2-4701-9c35-f52586272159/.user_uploaded/media_1793476527886_d20a085d.png'
$srcBannerPath = 'C:/Users/EikoMotsu/.gemini/antigravity/brain/fe15eca1-c7d2-4701-9c35-f52586272159/.user_uploaded/media_1793476523343_6128a496.jpg'

$publicDir = 'D:/deploy pulse/packages/frontend/public'
$assetsDir = 'D:/deploy pulse/packages/frontend/src/assets'

if (!(Test-Path $publicDir)) {
    New-Item -ItemType Directory -Path $publicDir -Force | Out-Null
}
if (!(Test-Path $assetsDir)) {
    New-Item -ItemType Directory -Path $assetsDir -Force | Out-Null
}

# 1. Copy Master Icon and Master Banner to public and src/assets
Copy-Item $srcIconPath "$publicDir/logo-icon.png" -Force
Copy-Item $srcIconPath "$assetsDir/logo-icon.png" -Force
Copy-Item $srcBannerPath "$publicDir/logo-horizontal.jpg" -Force
Copy-Item $srcBannerPath "$assetsDir/logo-horizontal.jpg" -Force

# Convert banner to PNG as well for maximum web compatibility
$bannerImg = [System.Drawing.Image]::FromFile($srcBannerPath)
$bannerImg.Save("$publicDir/logo-horizontal.png", [System.Drawing.Imaging.ImageFormat]::Png)
$bannerImg.Save("$assetsDir/logo-horizontal.png", [System.Drawing.Imaging.ImageFormat]::Png)
$bannerImg.Dispose()

# Helper function to resize image with high quality bicubic interpolation
function Resize-Image {
    param(
        [System.Drawing.Image]$source,
        [int]$width,
        [int]$height,
        [string]$outputPath
    )
    $destRect = New-Object System.Drawing.Rectangle(0, 0, $width, $height)
    $destImage = New-Object System.Drawing.Bitmap($width, $height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)

    $graphics = [System.Drawing.Graphics]::FromImage($destImage)
    $graphics.CompositingMode = [System.Drawing.Drawing2D.CompositingMode]::SourceOver
    $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

    $graphics.Clear([System.Drawing.Color]::Transparent)
    $graphics.DrawImage($source, $destRect, 0, 0, $source.Width, $source.Height, [System.Drawing.GraphicsUnit]::Pixel)
    $graphics.Dispose()

    $destImage.Save($outputPath, [System.Drawing.Imaging.ImageFormat]::Png)
    return $destImage
}

$masterIcon = [System.Drawing.Image]::FromFile($srcIconPath)

# 2. Generate PNG Favicons
$png16 = Resize-Image -source $masterIcon -width 16 -height 16 -outputPath "$publicDir/favicon-16x16.png"
$png32 = Resize-Image -source $masterIcon -width 32 -height 32 -outputPath "$publicDir/favicon-32x32.png"
$png48 = Resize-Image -source $masterIcon -width 48 -height 48 -outputPath "$publicDir/favicon-48x48.png"
$png180 = Resize-Image -source $masterIcon -width 180 -height 180 -outputPath "$publicDir/apple-touch-icon.png"
$png192 = Resize-Image -source $masterIcon -width 192 -height 192 -outputPath "$publicDir/android-chrome-192x192.png"
$png512 = Resize-Image -source $masterIcon -width 512 -height 512 -outputPath "$publicDir/android-chrome-512x512.png"

# Copy standard 32x32 as favicon.png
Copy-Item "$publicDir/favicon-32x32.png" "$publicDir/favicon.png" -Force

# 3. Create Multi-Resolution favicon.ico (16x16, 32x32, 48x48) with PNG encoding
$sizes = @(16, 32, 48)
$pngBytesList = @()

foreach ($s in $sizes) {
    $ms = New-Object System.IO.MemoryStream
    $resized = Resize-Image -source $masterIcon -width $s -height $s -outputPath "$publicDir/tmp_$s.png"
    $resized.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $pngBytesList += ,$ms.ToArray()
    $resized.Dispose()
    $ms.Dispose()
    Remove-Item "$publicDir/tmp_$s.png" -Force
}

$masterIcon.Dispose()
$png16.Dispose()
$png32.Dispose()
$png48.Dispose()
$png180.Dispose()
$png192.Dispose()
$png512.Dispose()

$icoStream = [System.IO.File]::Create("$publicDir/favicon.ico")
$bw = New-Object System.IO.BinaryWriter($icoStream)

# ICONDIR header
$bw.Write([uint16]0) # Reserved
$bw.Write([uint16]1) # Type (1 = ICO)
$bw.Write([uint16]$sizes.Length) # Count

# Header is 6 bytes + 16 bytes per entry
$dataOffset = 6 + (16 * $sizes.Length)

for ($i = 0; $i -lt $sizes.Length; $i++) {
    $s = $sizes[$i]
    $bytes = $pngBytesList[$i]

    # ICONDIRENTRY
    $bw.Write([byte]$s)               # Width
    $bw.Write([byte]$s)               # Height
    $bw.Write([byte]0)                # ColorCount
    $bw.Write([byte]0)                # Reserved
    $bw.Write([uint16]1)              # Planes
    $bw.Write([uint16]32)             # BitCount
    $bw.Write([uint32]$bytes.Length)  # BytesInRes
    $bw.Write([uint32]$dataOffset)    # ImageOffset

    $dataOffset += $bytes.Length
}

# Write PNG data for each entry
for ($i = 0; $i -lt $sizes.Length; $i++) {
    $bw.Write($pngBytesList[$i])
}

$bw.Flush()
$bw.Close()
$icoStream.Close()

Write-Host "Favicons and Logo Assets generated successfully in $publicDir and $assetsDir"

