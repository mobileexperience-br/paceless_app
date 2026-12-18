package expo.modules.workoutnotification

import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

class WorkoutNotificationActionItem : Record {
  @Field var key: String = ""
  @Field var label: String = ""
}

class WorkoutNotificationContent : Record {
  @Field var channelSuffix: String = ""
  @Field var header: String = ""
  @Field var title: String = ""
  @Field var text: String = ""
  @Field var color: String = ""
  @Field var chronometerBaseMs: Double? = null
  @Field var actions: List<WorkoutNotificationActionItem> = emptyList()
}
