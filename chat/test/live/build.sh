#!/bin/bash
# Проверочная сборка: отдельное приложение, два аккаунта в живой сети
set -e; cd "$(dirname "$0")/../.."; BT=$ANDROID_HOME/build-tools/35.0.0; J=$ANDROID_HOME/platforms/android-35/android.jar; O=android/out-live
rm -rf $O; mkdir -p $O/cls $O/assets; cp dist/app.js $O/assets/; cp "${JS:-test/live/live.js}" $O/assets/live.js; sed 's#</body>#<script src="live.js"></script></body>#' dist/index.html > $O/assets/index.html
sed 's/<manifest /<manifest package="app.rhenym.live" /;s/android:label="Rhenym"/android:label="Rhenym проверка"/;s/".MainActivity"/".LiveActivity"/;s/".StayService"/"app.rhenym.StayService"/;s/".BootReceiver"/"app.rhenym.BootReceiver"/' android/app/src/main/AndroidManifest.xml > $O/AndroidManifest.xml
$BT/aapt2 compile --dir android/app/src/main/res -o $O/res.zip; mkdir -p $O/gen; $BT/aapt2 link --java $O/gen --extra-packages app.rhenym -o $O/u.apk -I $J --manifest $O/AndroidManifest.xml -A $O/assets --min-sdk-version 26 --target-sdk-version 34 --version-code 1 --version-name live $O/res.zip
mkdir -p $O/j; sed "s/a\.live\.invalid/${HA:-a}.live.invalid/;s/b\.live\.invalid/${HB:-b}.live.invalid/" test/live/LiveActivity.java > $O/j/LiveActivity.java
javac -encoding UTF-8 --release 11 -cp $J -d $O/cls $O/j/LiveActivity.java $O/gen/app/rhenym/R.java android/app/src/main/java/app/rhenym/*.java; $BT/d8 --release --min-api 26 --lib $J --output $O $(find $O/cls -name '*.class'); (cd $O && zip -q u.apk classes.dex); $BT/zipalign -f 4 $O/u.apk $O/a.apk
$BT/apksigner sign --ks android/rhenym.keystore --ks-pass env:RHENYM_KS --out "${OUT:-RhenymLive.apk}" $O/a.apk
