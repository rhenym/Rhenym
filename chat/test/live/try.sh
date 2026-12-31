#!/bin/bash
# Копия настоящего приложения под другим именем пакета, для проверки уведомлений
set -e; cd "$(dirname "$0")/../.."; BT=$ANDROID_HOME/build-tools/35.0.0; J=$ANDROID_HOME/platforms/android-35/android.jar; O=android/out-live; M=android/app/src/main
rm -rf $O; mkdir -p $O/cls $O/assets $O/gen; { [ -n "$PRE" ] && cat "$PRE"; cat dist/app.js; echo; cat ${JS:-test/live/note.js}; } > $O/assets/app.js; cp dist/index.html $O/assets/
sed 's/<manifest /<manifest package="app.rhenym.live" /;s/android:label="Rhenym"/android:label="Rhenym проба"/;s/".MainActivity"/"app.rhenym.TryActivity"/;s/".StayService"/"app.rhenym.StayService"/;s/".BootReceiver"/"app.rhenym.BootReceiver"/' $M/AndroidManifest.xml > $O/AndroidManifest.xml
$BT/aapt2 compile --dir $M/res -o $O/res.zip; $BT/aapt2 link --java $O/gen --extra-packages app.rhenym -o $O/u.apk -I $J --manifest $O/AndroidManifest.xml -A $O/assets --min-sdk-version 26 --target-sdk-version 34 --version-code 2 --version-name try $O/res.zip
javac -encoding UTF-8 --release 11 -cp $J -d $O/cls $O/gen/app/rhenym/R.java $M/java/app/rhenym/*.java test/live/TryActivity.java; $BT/d8 --release --min-api 26 --lib $J --output $O $(find $O/cls -name '*.class'); (cd $O && zip -q u.apk classes.dex); $BT/zipalign -f 4 $O/u.apk $O/a.apk; $BT/apksigner sign --ks android/rhenym.keystore --ks-pass env:RHENYM_KS --out RhenymLive.apk $O/a.apk
