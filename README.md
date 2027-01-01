# Rhenym

A messenger over the [Nym](https://nym.com) mixnet and a NYM wallet in one Android app. [На русском ниже](#rhenym-на-русском)

> **Unofficial app.** Not affiliated with or endorsed by Nym Technologies SA. It has had no independent security audit. Use it at your own risk, and start with a new wallet and a small amount.

<p><img src="docs/chat.png" width="38%" alt="Chat"> <img src="docs/balance.png" width="24%" alt="Balance"> <img src="docs/delegation.png" width="24%" alt="Delegation"></p>

## Features

- Private and group chats, photos, documents, polls, reactions, stickers. Messages are encrypted and travel through Nym.
- Sign in with a seed phrase: no phone number, no email. One phrase opens both the chats and the wallet.
- Large groups work as a mesh: members relay messages to each other. Your own server can be an anchor member.
- Choice of the Nym entry node, automatic or manual.
- Wallet: balance, transfers, delegation, bonding. Keys stay on the phone.
- Seven languages: English, Russian, Spanish, German, French, Arabic, Chinese.

## Chat access

Free for the first 7 days. After that, any one of these: at least 100 NYM delegated, your own node bonded with at least 100 NYM, or 100 NYM sent to the developer for every 30 days. The wallet works without this. The browser chat has no payment.

## Installation

Version 1.11.0 (chat 0.35). Install it over the old app, do not uninstall the old one. What is new:

- Voice messages: hold the button to record, release to send. A recording can be turned into text on the phone.
- New stickers.
- Security fixes, so everyone is advised to update.

**Groups:** every member needs this version. Members with an older one no longer receive group messages until they update. Personal chats keep working.

The files are in the [`download/`](download) folder.

| File | Purpose |
|---|---|
| [`Rhenym-Wallet.apk`](download/Rhenym-Wallet.apk?raw=true) | The Rhenym app: chat and wallet. Android 8.0+, 64-bit ARM |
| [`Rhenym.html`](download/Rhenym.html?raw=true) | The chat in a browser on a computer |
| [`rhenym-anchor.sh`](download/rhenym-anchor.sh?raw=true) | Anchor member for an Ubuntu server |

Check the SHA-256 of the file against [`SHA256SUMS`](download/SHA256SUMS). The APK is signed with a certificate whose SHA-256 is:

`66d6713b37ba5c689c98b8ae4591329cdb3fc4e7690961100ee8eca4da23f1bd`

Every file also comes with a signature, `<file>.minisig`. It shows that the file was released by the author of Rhenym and has not been replaced since. Install [minisign](https://jedisct1.github.io/minisign/), put the file and its signature in one folder and run, for example:

```
minisign -Vm rhenym-anchor.sh -P RWSj3hsPQ92e8nkeF/SdE/GUJ20MJQvMOG1I+dvpSYtEGC4CuWUrthLu
```

“Signature and comment signature verified” means that the file is genuine. The line “Trusted comment” also names the release: compare it with the version you are downloading, because an old file passes the check too. If the check fails, do not open the file. Keep the key above: it stays the same for all releases, and a different key next time is a warning sign. The check is only as good as the key, so take it from a copy you saved earlier rather than from the page you download from.

Write your seed phrase down on paper. Nobody can recover it for you.

## What is inside

| Folder | Contents |
|---|---|
| [`chat/`](chat) | The chat, its Android build, the server program, tests |
| [`wallet/`](wallet) | The wallet files that differ from the [base](https://github.com/kansensus2/nym-android-wallet/tree/android-v1.2.24-r3), and a script that assembles the full source |

## Build

    bash wallet/apply.sh                     # the full source appears in wallet/work

Then follow the “Build” section of [`wallet/nym-wallet/ANDROID.md`](wallet/nym-wallet/ANDROID.md#build). Everyone uses their own signing key; there is none in the repository.

## Licence

[GPL-3.0](LICENSE). The wallet is based on [nymtech/nym](https://github.com/nymtech/nym); individual files keep their own licence (Apache-2.0, GPL-3.0), stated at the top of each file. Chat libraries: [THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md). Name and logo: [TRADEMARK.md](TRADEMARK.md).

---

# Rhenym на русском

Чат через микснет [Nym](https://nym.com) и кошелёк NYM в одном приложении для Android. [In English above](#rhenym)

> **Неофициальное приложение.** Не связано с Nym Technologies SA и не одобрено ею. Независимого аудита безопасности не было. Используйте на свой риск, начните с нового кошелька и небольшой суммы.

## Что умеет

- Личные и групповые чаты, фото, документы, опросы, реакции, стикеры. Сообщения зашифрованы и идут через Nym.
- Вход по сид-фразе: без номера телефона и почты. Чаты и кошелёк открывает одна фраза.
- Большие группы на «сетке»: участники передают сообщения друг другу. Свой сервер можно сделать опорным участником.
- Выбор входной ноды Nym, автоматический или вручную.
- Кошелёк: баланс, переводы, делегирование, бондинг. Ключи остаются на телефоне.
- Семь языков: русский, английский, испанский, немецкий, французский, арабский, китайский.

## Доступ к чату

Первые 7 дней бесплатно. Дальше подходит любое из условий: делегировано от 100 NYM, своя нода в бондинге от 100 NYM или перевод 100 NYM разработчику за каждые 30 дней. Кошелёк работает и без этого. В чате для браузера оплаты нет.

## Установка

Версия 1.11.0 (чат 0.35). Ставьте поверх старой, прежнее приложение не удаляйте. Что нового:

- Голосовые сообщения: удерживайте кнопку, чтобы записать, отпустите, чтобы отправить. Запись можно превратить в текст прямо на телефоне.
- Новые стикеры.
- Исправления безопасности, поэтому обновиться рекомендуется всем.

**Группы:** эта версия нужна каждому участнику. Кто остался на старой, не получает сообщения групп, пока не обновится. Личные чаты работают.

Готовые файлы лежат в папке [`download/`](download).

| Файл | Для чего |
|---|---|
| [`Rhenym-Wallet.apk`](download/Rhenym-Wallet.apk?raw=true) | Приложение Rhenym: чат и кошелёк. Android 8.0+, 64-битный ARM |
| [`Rhenym.html`](download/Rhenym.html?raw=true) | Чат в браузере на компьютере |
| [`rhenym-anchor.sh`](download/rhenym-anchor.sh?raw=true) | Опорный участник для сервера Ubuntu |

Сверьте SHA-256 файла с [`SHA256SUMS`](download/SHA256SUMS). APK подписан сертификатом, его SHA-256:

`66d6713b37ba5c689c98b8ae4591329cdb3fc4e7690961100ee8eca4da23f1bd`

К каждому файлу приложена и подпись, `<файл>.minisig`. Она показывает, что файл выпустил автор Rhenym и его с тех пор не подменили. Установите [minisign](https://jedisct1.github.io/minisign/), положите файл и подпись в одну папку и выполните, например:

```
minisign -Vm rhenym-anchor.sh -P RWSj3hsPQ92e8nkeF/SdE/GUJ20MJQvMOG1I+dvpSYtEGC4CuWUrthLu
```

Ответ «Signature and comment signature verified» значит, что файл настоящий. В строке «Trusted comment» указан выпуск: сравните его с версией, которую скачиваете, потому что старый файл проверку тоже пройдёт. Если проверка не прошла, не открывайте файл. Сохраните ключ из команды: он один для всех выпусков, и другой ключ в следующий раз должен насторожить. Проверка надёжна, только если надёжен сам ключ: берите его из сохранённой раньше копии, а не со страницы, с которой качаете файл.

Сид-фразу запишите на бумаге. Восстановить её никто не сможет.

## Что внутри

| Папка | Содержание |
|---|---|
| [`chat/`](chat) | Чат, его сборка для Android, программа для сервера, тесты |
| [`wallet/`](wallet) | Файлы кошелька, которые отличаются от [основы](https://github.com/kansensus2/nym-android-wallet/tree/android-v1.2.24-r3), и скрипт сборки полного кода |

## Сборка

    bash wallet/apply.sh                     # полный код появится в wallet/work

Дальше по разделу «Сборка» в [`wallet/nym-wallet/ANDROID.md`](wallet/nym-wallet/ANDROID.md#сборка). Ключ подписи у каждого свой, в репозитории его нет.

## Лицензия

[GPL-3.0](LICENSE). Кошелёк основан на [nymtech/nym](https://github.com/nymtech/nym), отдельные файлы сохраняют свою лицензию (Apache-2.0, GPL-3.0), она указана в их начале. Библиотеки чата: [THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md). Название и логотип: [TRADEMARK.md](TRADEMARK.md).
