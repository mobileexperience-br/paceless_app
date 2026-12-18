package expo.modules.workoutnotification

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class WorkoutActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val action = intent.getStringExtra(WorkoutNotificationBuilder.EXTRA_ACTION) ?: return
    WorkoutActionBus.dispatch(context, action)
  }
}
