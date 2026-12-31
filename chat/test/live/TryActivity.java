package app.rhenym;
/** Проба: «Назад» закрывает окно и убирает задачу, как смахивание из недавних. */
public class TryActivity extends MainActivity { @Override public void onBackPressed() { finishAndRemoveTask(); } }
