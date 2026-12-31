// Перенесено из Rhenym скриптом tools/to-wallet.mjs, правьте там
package app.rhenym;

import android.content.Context;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

/** Тема и язык. Лежат в файле, а не в настройках: в кошельке их читают и меняют два процесса, сам кошелёк и чат. */
public final class Look {
  private static final List<String> LANGS = Arrays.asList("ru", "en", "es", "de", "fr", "ar", "zh");
  private static File file(Context c) { return new File(c.getDataDir(), "look.json"); }
  /** Строка JSON {theme, lang}; пустая, если ещё ничего не выбирали. */
  public static String read(Context c) {
    try (FileInputStream in = new FileInputStream(file(c))) { byte[] b = new byte[256]; int n = in.read(b); return n <= 0 ? "" : new String(b, 0, n, StandardCharsets.UTF_8); } catch (IOException e) { return ""; }
  }
  public static void write(Context c, String json) {
    if (json == null || json.length() > 200) return; File t = new File(c.getDataDir(), "look." + android.os.Process.myPid());
    try (FileOutputStream o = new FileOutputStream(t)) { o.write(json.getBytes(StandardCharsets.UTF_8)); } catch (IOException e) { return; }
    if (!t.renameTo(file(c))) t.delete();
  }
  private static String get(Context c, String k) { try { return new org.json.JSONObject(read(c)).optString(k, ""); } catch (org.json.JSONException e) { return ""; } }
  public static String theme(Context c) { return get(c, "theme"); }
  public static boolean light(Context c) { return "light".equals(theme(c)); }
  /** Цвет фона страницы. */
  public static int back(Context c) { String t = theme(c); return "light".equals(t) ? 0xfff3f7ec : "gray".equals(t) ? 0xff33382f : 0xff0c0e0c; }
  static String lang(Context c) {
    String l = get(c, "lang"); if (LANGS.contains(l)) return l;
    l = Locale.getDefault().getLanguage(); return LANGS.contains(l) ? l : l.equals("uk") || l.equals("be") ? "ru" : "en";
  }
  /** Перевод строки, которую показывает сам Android. Порядок: английский, испанский, немецкий, французский, арабский, китайский. */
  public static String t(Context c, String ru) { int i = LANGS.indexOf(lang(c)); String[] all = WORDS.get(ru); return i < 1 || all == null ? ru : all[i - 1]; }
  private static final Map<String, String[]> WORDS = new HashMap<>();
  private static void add(String ru, String... all) { WORDS.put(ru, all); }
  static {
    add("Файл сохранён", "File saved", "Archivo guardado", "Datei gespeichert", "Fichier enregistré", "تم حفظ الملف", "文件已保存");
    add("Не удалось сохранить файл", "Could not save the file", "No se pudo guardar el archivo", "Datei konnte nicht gespeichert werden", "Impossible d'enregistrer le fichier", "تعذّر حفظ الملف", "无法保存文件");
    add("Введите пароль, чтобы получать сообщения", "Enter your password to receive messages", "Escribe tu contraseña para recibir mensajes", "Gib dein Passwort ein, um Nachrichten zu erhalten", "Saisissez votre mot de passe pour recevoir les messages", "أدخل كلمة المرور لاستلام الرسائل", "输入密码以接收消息");
    add("Откройте настройки батареи в телефоне", "Open the battery settings on your phone", "Abre los ajustes de batería del teléfono", "Öffne die Akkueinstellungen des Telefons", "Ouvrez les réglages de batterie du téléphone", "افتح إعدادات البطارية في الهاتف", "请打开手机的电池设置");
    add("На счёт поступили NYM", "NYM received", "Has recibido NYM", "NYM eingegangen", "NYM reçus", "وصلت NYM إلى حسابك", "收到 NYM");
    add("Поступления NYM", "Incoming NYM", "Ingresos de NYM", "Eingehende NYM", "NYM entrants", "NYM الواردة", "NYM 入账");
    add("Новое сообщение", "New message", "Mensaje nuevo", "Neue Nachricht", "Nouveau message", "رسالة جديدة", "新消息");
    add("Связь с Nym", "Nym connection", "Conexión con Nym", "Verbindung zu Nym", "Connexion à Nym", "الاتصال بشبكة Nym", "Nym 连接");
    add("Сообщения", "Messages", "Mensajes", "Nachrichten", "Messages", "الرسائل", "消息");
    add("Rhenym на связи", "Rhenym is connected", "Rhenym está conectado", "Rhenym ist verbunden", "Rhenym est connecté", "Rhenym متصل", "Rhenym 已连接");
    add("Сообщения приходят через Nym", "Messages arrive through Nym", "Los mensajes llegan por Nym", "Nachrichten kommen über Nym an", "Les messages arrivent par Nym", "تصل الرسائل عبر Nym", "消息通过 Nym 送达");
    add("Вход в Rhenym", "Sign in to Rhenym", "Entrar en Rhenym", "Bei Rhenym anmelden", "Connexion à Rhenym", "الدخول إلى Rhenym", "登录 Rhenym");
    add("Кошелёк закрыт", "The wallet is locked", "La cartera está bloqueada", "Die Wallet ist gesperrt", "Le portefeuille est verrouillé", "المحفظة مقفلة", "钱包已锁定");
    add("Подтвердите, что это вы", "Confirm that it is you", "Confirma que eres tú", "Bestätige, dass du es bist", "Confirmez que c'est bien vous", "أكّد أنك أنت", "请确认是您本人");
    add("Открыть", "Unlock", "Desbloquear", "Entsperren", "Déverrouiller", "فتح", "解锁");
    add("Войти по паролю или фразе", "Use the password or recovery phrase", "Usar la contraseña o la frase", "Passwort oder Phrase verwenden", "Utiliser le mot de passe ou la phrase", "استخدام كلمة المرور أو العبارة", "使用密码或助记词");
    add("Чат закрыт. Откройте приложение и проверьте доступ", "The chat is closed. Open the app and check your access", "El chat está cerrado. Abre la aplicación y comprueba el acceso", "Der Chat ist geschlossen. Öffne die App und prüfe den Zugang", "Le chat est fermé. Ouvrez l'application et vérifiez l'accès", "الدردشة مغلقة. افتح التطبيق وتحقق من الوصول", "聊天已关闭。请打开应用检查访问权限");
  }
}
