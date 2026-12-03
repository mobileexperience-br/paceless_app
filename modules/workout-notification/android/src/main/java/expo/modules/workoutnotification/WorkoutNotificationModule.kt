package expo.modules.workoutnotification

import android.content.Context
import android.content.Intent
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class WorkoutNotificationModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext)

  override fun definition() = ModuleDefinition {
    Name("WorkoutNotification")

    Events("onAction")

    OnStartObserving("onAction") {
      WorkoutActionBus.listener = { action -> sendEvent("onAction", mapOf("action" to action)) }
    }

    OnStopObserving("onAction") {
      WorkoutActionBus.listener = null
    }

    OnDestroy {
      WorkoutActionBus.listener = null
    }

    Function("update") { content: WorkoutNotificationContent ->
      WorkoutNotificationBuilder.publish(context, content)
    }

    Function("consumePendingAction") {
      appContext.currentActivity?.intent?.let { handleIntent(it) }
      WorkoutActionBus.consume(context)
    }

    OnNewIntent { intent ->
      handleIntent(intent)
    }
  }

  private fun handleIntent(intent: Intent) {
    val action = intent.getStringExtra(WorkoutNotificationBuilder.EXTRA_ACTION) ?: return
    intent.removeExtra(WorkoutNotificationBuilder.EXTRA_ACTION)
    WorkoutActionBus.dispatch(context, action)
  }
}
