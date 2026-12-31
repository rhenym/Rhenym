#!/bin/bash
# Нужны: ANDROID_HOME (platforms;android-35, build-tools;35.0.0), JDK 17+, пароль ключа в RHENYM_KS
set -e; cd "$(dirname "$0")"; node build.mjs
BT=$ANDROID_HOME/build-tools/35.0.0; J=$ANDROID_HOME/platforms/android-35/android.jar; M=android/app/src/main; O=android/out
rm -rf $O; mkdir -p $O/cls $O/assets; cp dist/index.html dist/app.js $O/assets/
$BT/aapt2 compile --dir $M/res -o $O/res.zip
sed 's/<manifest /<manifest package="app.rhenym" /' $M/AndroidManifest.xml > $O/AndroidManifest.xml
mkdir -p $O/gen; $BT/aapt2 link --java $O/gen -o $O/u.apk -I $J --manifest $O/AndroidManifest.xml -A $O/assets --min-sdk-version 26 --target-sdk-version 34 --version-code 33 --version-name 0.32 $O/res.zip
javac -encoding UTF-8 --release 11 -cp $J -d $O/cls $O/gen/app/rhenym/R.java $M/java/app/rhenym/*.java
$BT/d8 --release --min-api 26 --lib $J --output $O $(find $O/cls -name '*.class')
(cd $O && zip -q u.apk classes.dex); $BT/zipalign -f 4 $O/u.apk $O/a.apk
[ -f android/rhenym.keystore ] || keytool -genkeypair -keystore android/rhenym.keystore -storetype PKCS12 -alias rhenym -keyalg RSA -keysize 3072 -validity 10000 -dname CN=Rhenym -storepass:env RHENYM_KS
$BT/apksigner sign --ks android/rhenym.keystore --ks-pass env:RHENYM_KS --out Rhenym.apk $O/a.apk
