param($exe,$url,$size,$prof)
$p = Start-Process -FilePath $exe -PassThru -ArgumentList @("--user-data-dir=$prof","--no-first-run","--no-default-browser-check","--window-position=-3200,0","--window-size=$size","--disable-backgrounding-occluded-windows","--disable-renderer-backgrounding","--disable-background-timer-throttling","--disable-features=CalculateNativeWinOcclusion","--new-window",$url)
Write-Output $p.Id
