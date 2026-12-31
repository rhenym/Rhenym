# Rhenym

Чат через микснет [Nym](https://nym.com) и кошелёк NYM в одном приложении для Android. [English below](#rhenym-in-english)

> **Неофициальное приложение.** Не связано с Nym Technologies SA и не одобрено ею. Независимого аудита безопасности не было. Используйте на свой риск, начните с нового кошелька и небольшой суммы.

<p><img src="docs/chat.png" width="38%" alt="Чат"> <img src="docs/balance.png" width="24%" alt="Баланс"> <img src="docs/delegation.png" width="24%" alt="Делегирование"></p>

## Что умеет

- Личные и групповые чаты, фото, документы, опросы, реакции, стикеры. Сообщения зашифрованы и идут через Nym.
- Вход по сид-фразе: без номера телефона и почты. Чаты и кошелёк открывает одна фраза.
- Большие группы на «сетке»: участники передают сообщения друг другу. Свой сервер можно сделать опорным участником.
- Выбор входной ноды Nym, автоматический или вручную.
- Кошелёк: баланс, переводы, делегирование, бондинг. Ключи остаются на телефоне.
- Семь языков: русский, английский, испанский, немецкий, французский, арабский, китайский.

## Доступ к чату в полной версии

Первые 7 дней бесплатно. Дальше подходит любое из условий: делегировано от 100 NYM, своя нода в бондинге от 100 NYM или перевод 100 NYM разработчику за каждые 30 дней. Кошелёк работает и без этого. В отдельном чате без кошелька оплаты нет.

## Установка

Версия 1.10.1 (чат 0.32). В ней исправления безопасности, обновиться рекомендуется всем: ставьте поверх, старое приложение не удаляйте.

Готовые файлы лежат в папке [`download/`](download).

| Файл | Для чего |
|---|---|
| [`Rhenym-Wallet.apk`](download/Rhenym-Wallet.apk) | Полная версия: чат и кошелёк. Android 8.0+, 64-битный ARM |
| [`Rhenym.apk`](download/Rhenym.apk) | Только чат, пока прежняя версия 0.31 |
| [`Rhenym.html`](download/Rhenym.html) | Чат в браузере на компьютере |
| [`rhenym-anchor.sh`](download/rhenym-anchor.sh) | Опорный участник для сервера Ubuntu |

Сверьте SHA-256 файла с [`SHA256SUMS`](download/SHA256SUMS). Обе версии подписаны одним сертификатом, его SHA-256:

`66d6713b37ba5c689c98b8ae4591329cdb3fc4e7690961100ee8eca4da23f1bd`

Сид-фразу запишите на бумаге. Восстановить её никто не сможет.

## Что внутри

| Папка | Содержание |
|---|---|
| [`chat/`](chat) | Чат, его сборка для Android, программа для сервера, тесты |
| [`wallet/`](wallet) | Файлы кошелька, которые отличаются от [основы](https://github.com/kansensus2/nym-android-wallet/tree/android-v1.2.24-r3), и скрипт сборки полного кода |

## Сборка

Только чат:

    cd chat && npm ci && node build.mjs      # dist/Rhenym.html
    ANDROID_HOME=... RHENYM_KS=пароль ./build-apk.sh

Полная версия:

    ./wallet/apply.sh                        # полный код появится в wallet/work

Дальше по разделу «Сборка» в [`wallet/nym-wallet/ANDROID.md`](wallet/nym-wallet/ANDROID.md). Ключ подписи у каждого свой, в репозитории его нет.

## Что важно знать о приватности

- Каталог имён и список нод запрашиваются напрямую, эти серверы видят ваш IP. Входная нода Nym тоже его видит.
- Кошелёк обращается к блокчейну напрямую, не через микснет.
- Полной прямой секретности нет: если сид-фраза утекла, перехваченные раньше сообщения можно расшифровать.

Подробнее в [`chat/README.md`](chat/README.md#известные-ограничения).

## Лицензия

[GPL-3.0](LICENSE). Кошелёк основан на [nymtech/nym](https://github.com/nymtech/nym), отдельные файлы сохраняют свою лицензию (Apache-2.0, GPL-3.0), она указана в их начале. Название и логотип: [TRADEMARK.md](TRADEMARK.md).

---

# Rhenym in English

A messenger over the [Nym](https://nym.com) mixnet and a NYM wallet in one Android app.

> **Unofficial app.** Not affiliated with or endorsed by Nym Technologies SA. It has had no independent security audit. Use it at your own risk, and start with a new wallet and a small amount.

- Private and group chats, photos, documents, polls. Messages are encrypted and travel through Nym.
- Sign in with a seed phrase: no phone number, no email.
- Large groups work as a mesh, and your own server can be an anchor member.
- Wallet: balance, transfers, delegation, bonding. Keys stay on the phone.

**Chat access in the full version:** free for 7 days, then any one of these: 100 NYM delegated, 100 NYM bonded, or 100 NYM sent to the developer per 30 days. The standalone chat has no payment.

**Install:** version 1.10.1 (chat 0.32). It contains security fixes, and everyone is advised to update: install it over the old app, do not uninstall the old one. Get the files from [`download/`](download) and check them against [`SHA256SUMS`](download/SHA256SUMS). `Rhenym.apk` is the chat only and is still the previous version, 0.31.

**Build:** `chat/` is the messenger; `wallet/apply.sh` fetches the public base, applies the changes from `wallet/` and adds the chat. Then follow [`ANDROID.md`](wallet/nym-wallet/ANDROID.md).

**Privacy limits:** the name directory, node list and blockchain are contacted directly and see your IP; the entry node does too. There is no full forward secrecy.

**Licence:** [GPL-3.0](LICENSE); individual files keep the licence stated in their headers. Name and logo: [TRADEMARK.md](TRADEMARK.md).
