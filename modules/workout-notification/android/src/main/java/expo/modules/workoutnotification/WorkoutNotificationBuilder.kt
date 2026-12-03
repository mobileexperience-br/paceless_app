package expo.modules.workoutnotification

import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.drawable.Icon
import android.os.Build

object WorkoutNotificationBuilder {
  const val EXTRA_ACTION = "paceless.workoutAction"
  private const val ACTION_FINISH = "finish"
  private const val REQUEST_OPEN = 7100

  fun publish(context: Context, content: WorkoutNotificationContent): Boolean {
    val manager = context.getSystemService(NotificationManager::class.java) ?: return false
    val suffix = ":${content.channelSuffix}"
    val active = manager.activeNotifications.firstOrNull {
      it.packageName == context.packageName &&
        (it.notification.flags and Notification.FLAG_FOREGROUND_SERVICE) != 0 &&
        it.notification.channelId?.endsWith(suffix) == true
    } ?: return false
    val icon = iconRes(context)
    val builder = Notification.Builder(context, active.notification.channelId)
      .setSmallIcon(icon)
      .setContentTitle(content.title)
      .setContentText(content.text)
      .setSubText(content.header)
      .setColorized(false)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setCategory(category())
      .setContentIntent(launch(context, null, REQUEST_OPEN))
    parseColor(content.color)?.let { builder.setColor(it) }
    val base = content.chronometerBaseMs
    if (base != null) {
      builder.setWhen(base.toLong()).setShowWhen(true).setUsesChronometer(true)
    } else {
      builder.setShowWhen(false).setUsesChronometer(false)
    }
    content.actions.forEachIndexed { index, item ->
      val intent = if (item.key == ACTION_FINISH) launch(context, item.key, REQUEST_OPEN + 1 + index)
      else broadcast(context, item.key, REQUEST_OPEN + 1 + index)
      builder.addAction(Notification.Action.Builder(Icon.createWithResource(context, icon), item.label, intent).build())
    }
    manager.notify(active.id, builder.build())
    return true
  }

  private fun launch(context: Context, action: String?, requestCode: Int): PendingIntent? {
    val intent = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return null
    intent.flags = Intent.FLAG_ACTIVITY_SINGLE_TOP
    action?.let { intent.putExtra(EXTRA_ACTION, it) }
    return PendingIntent.getActivity(context, requestCode, intent, flags())
  }

  private fun broadcast(context: Context, action: String, requestCode: Int): PendingIntent {
    val intent = Intent(context, WorkoutActionReceiver::class.java).putExtra(EXTRA_ACTION, action)
    return PendingIntent.getBroadcast(context, requestCode, intent, flags())
  }

  private fun flags(): Int = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE

  private fun category(): String =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) Notification.CATEGORY_WORKOUT else Notification.CATEGORY_SERVICE

  private fun iconRes(context: Context): Int =
    context.resources.getIdentifier("notification_icon", "drawable", context.packageName)
      .takeIf { it != 0 } ?: context.applicationInfo.icon

  private fun parseColor(value: String): Int? = try {
    Color.parseColor(value)
  } catch (e: IllegalArgumentException) {
    null
  }
}
