// Explicit projections shared by account-scoped loaders.
export const columns = {
  profiles: "id,display_name,timezone,preferences,created_at,updated_at",
  user_settings: "id,user_id,theme,timezone,week_starts_on,date_format,default_analytics_period,reminders_enabled,preferences,created_at,updated_at",
  habits: "id,user_id,name,description,category,icon,color,measurement_type,target_value,unit,frequency,scheduled_days,weekly_target_days,start_date,end_date,priority,status,created_at,updated_at",
  habit_logs: "id,habit_id,user_id,tracking_date,status,actual_value,target_value_snapshot,note,skip_reason,created_at,updated_at",
  habit_reminders: "id,habit_id,user_id,reminder_time,enabled,created_at,updated_at",
  weekly_reviews: "id,user_id,period_start,period_end,summary,created_at",
  tasks: "id,user_id,title,description,category_id,priority,status,start_at,deadline_at,original_deadline_at,completed_at,estimated_duration,progress_percentage,progress_mode,tags,project_group,created_at,updated_at,archived_at",
  task_categories: "id,user_id,name,color,created_at",
  task_subtasks: "id,task_id,user_id,title,is_completed,completed_at,sort_order,created_at,updated_at",
  task_reminders: "id,task_id,user_id,reminder_at,is_enabled,notification_status,created_at",
  task_deadline_history: "id,task_id,user_id,previous_deadline_at,new_deadline_at,reason,created_at",
} as const;
