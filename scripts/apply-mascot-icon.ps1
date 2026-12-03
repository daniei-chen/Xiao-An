param(
  [string]$SourceImage = "d:\AI\Gemini\1\行测小助手\apps\web\assets\app-icon-master.jpg"
)
Add-Type -AssemblyName System.Drawing

$resDir = "d:\AI\Gemini\1\行测小助手\apps\web\android\app\src\main\res"
$publicDir = "d:\AI\Gemini\1\行测小助手\apps\web\public"
New-Item -ItemType Directory -Force -Path $publicDir | Out-Null

$src = [System.Drawing.Image]::FromFile($SourceImage)

function Save-MaskedIcon {
  param([int]$Size, [string]$OutPath, [string]$Shape, [double]$Zoom = 1.0)
  $bmp = New-Object System.Drawing.Bitmap($Size, $Size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.Clear([System.Drawing.Color]::Transparent)

  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  if ($Shape -eq "circle") {
    $pad = [float]($Size * 0.03)
    $path.AddEllipse($pad, $pad, [float]($Size - $pad * 2), [float]($Size - $pad * 2))
    $g.SetClip($path)
  } elseif ($Shape -eq "squircle") {
    $pad = [float]($Size * 0.035)
    $w = [float]($Size - $pad * 2)
    $r = [float]($w * 0.23)
    $d = $r * 2
    $path.AddArc($pad, $pad, $d, $d, 180, 90)
    $path.AddArc($pad + $w - $d, $pad, $d, $d, 270, 90)
    $path.AddArc($pad + $w - $d, $pad + $w - $d, $d, $d, 0, 90)
    $path.AddArc($pad, $pad + $w - $d, $d, $d, 90, 90)
    $path.CloseFigure()
    $g.SetClip($path)
  }

  # Crop slightly from center when Zoom > 1 so mascot fills nicely
  $srcW = $src.Width / $Zoom
  $srcH = $src.Height / $Zoom
  $srcX = ($src.Width - $srcW) / 2.0
  $srcY = ($src.Height - $srcH) / 2.0
  $srcRect = New-Object System.Drawing.RectangleF([float]$srcX, [float]$srcY, [float]$srcW, [float]$srcH)
  $dstRect = New-Object System.Drawing.RectangleF(0, 0, [float]$Size, [float]$Size)
  $g.DrawImage($src, $dstRect, $srcRect, [System.Drawing.GraphicsUnit]::Pixel)

  $g.Dispose()
  $path.Dispose()
  $bmp.Save($OutPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
}

$mipmaps = @(
  @{ dir = "mipmap-mdpi"; icon = 48; fg = 108 },
  @{ dir = "mipmap-hdpi"; icon = 72; fg = 162 },
  @{ dir = "mipmap-xhdpi"; icon = 96; fg = 216 },
  @{ dir = "mipmap-xxhdpi"; icon = 144; fg = 324 },
  @{ dir = "mipmap-xxxhdpi"; icon = 192; fg = 432 }
)

foreach ($m in $mipmaps) {
  $d = Join-Path $resDir $m.dir
  New-Item -ItemType Directory -Force -Path $d | Out-Null
  # Legacy squircle & round icons (zoom 1.24 so mascot looks large and vivid!)
  Save-MaskedIcon -Size $m.icon -OutPath (Join-Path $d "ic_launcher.png") -Shape "squircle" -Zoom 1.24
  Save-MaskedIcon -Size $m.icon -OutPath (Join-Path $d "ic_launcher_round.png") -Shape "circle" -Zoom 1.24
  # Adaptive foreground (108dp canvas where center 66dp is visible -> zoom 0.94 keeps full ears/pencil inside safe zone!)
  Save-MaskedIcon -Size $m.fg -OutPath (Join-Path $d "ic_launcher_foreground.png") -Shape "full" -Zoom 1.0
}

# Web favicon & Apple touch icon
Save-MaskedIcon -Size 180 -OutPath (Join-Path $publicDir "apple-touch-icon.png") -Shape "squircle" -Zoom 1.24
Save-MaskedIcon -Size 64 -OutPath (Join-Path $publicDir "favicon.png") -Shape "squircle" -Zoom 1.24

$src.Dispose()
Write-Output "Applied adorable 3D mascot app icon to all Android mipmaps and Web favicon!"
