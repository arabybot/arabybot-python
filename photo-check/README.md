# Stop a deploy when a photo says too much

A website serves the very file you put in it. A photo straight from a phone can carry the place it was taken, the serial number of the camera, or a small copy that still shows what you cropped away. These settings for [ExifTool](https://exiftool.org/) find such photos and take only that out.

Copyright, author, credit, licence, title, alt text, the colours, the direction, and the mark that says a picture was made by AI all stay: Google [reads the first ones from the file](https://developers.google.com/search/docs/appearance/structured-data/image-license-metadata) and [asks shops to keep the last one](https://support.google.com/merchants/answer/14743464).

## In a deployment

Copy the three files into your repository, for example as `photo-check/`, and add a step before the upload:

```yaml
      - run: sudo apt-get update -qq && sudo apt-get install -y -qq libimage-exiftool-perl
      - name: No photo gives away where it was taken
        run: |
          if exiftool -config photo-check/webphotos.config -@ photo-check/webphotos-check.args -common_args dist; then
            echo "::error::These photos say more than they should. Clean them with webphotos-clean.args"; exit 1
          fi
```

The step prints each photo with what it tells, for example:

```
dist/team/omar.jpg: place 30.04440, 31.23570; iPhone 17, 2026:12:27 14:05:33
dist/shop/bike.jpg: uncropped small copy
```

## On your computer

```sh
exiftool -config webphotos.config -@ webphotos-check.args -common_args public    # only lists
exiftool -config webphotos.config -@ webphotos-clean.args -common_args public    # takes it out
exiftool -delete_original -r public                                              # after a look at the result
```

Photos that give nothing away are not touched, and the picture itself is not compressed again. Do not upload the `_original` copies.

For a few photos, the same rules work in the browser, without an upload: https://arabyhost.com/en/tools/photo-privacy-checker/

Written with the help of an AI assistant and tested with ExifTool on every push (`test/check.sh`).
