-- Ana sayfadaki hareketli alan için GIF de yüklenebilsin. Mevcut dosyalar değişmez.
update storage.buckets set allowed_mime_types = array_append(allowed_mime_types, 'image/gif')
 where id = 'urun-gorselleri' and not ('image/gif' = any(allowed_mime_types));
