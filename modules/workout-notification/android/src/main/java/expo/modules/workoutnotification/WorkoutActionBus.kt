package expo.modules.workoutnotification

import android.content.Context

object WorkoutActionBus {
  private const val PREFS = "paceless_workout_notification"
  private const val KEY_ACTION = "pending_action"
  private const val KEY_AT = "pending_at"
  private const val PENDING_TTL_MS = 120_000L

  @Volatile
  var listener: ((String) -> Unit)? = null

  fun dispatch(context: Context, action: String) {
    val current = listener
    if (current != null) {
      current(action)
      return
    }
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
      .putString(KEY_ACTION, action)
      .putLong(KEY_AT, System.currentTimeMillis())
      .apply()
  }

  fun consume(context: Context): String? {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val action = prefs.getString(KEY_ACTION, null) ?: return null
    val at = prefs.getLong(KEY_AT, 0L)
    prefs.edit().remove(KEY_ACTION).remove(KEY_AT).apply()
    return if (System.currentTimeMillis() - at <= PENDING_TTL_MS) action else null
  }
}
