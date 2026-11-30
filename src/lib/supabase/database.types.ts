
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "activity_days": {
                  Row: {
                    "active_kcal": number | null,"created_at": string,"id": string,"is_gym_day": boolean | null,"local_date": string,"resting_hr": number | null,"sleep_minutes": number | null,"source": Database["public"]['Enums']["data_source"],"steps": number | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active_kcal"?: number | null,"created_at"?: string,"id"?: string,"is_gym_day"?: boolean | null,"local_date": string,"resting_hr"?: number | null,"sleep_minutes"?: number | null,"source": Database["public"]['Enums']["data_source"],"steps"?: number | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "active_kcal"?: number | null,"created_at"?: string,"id"?: string,"is_gym_day"?: boolean | null,"local_date"?: string,"resting_hr"?: number | null,"sleep_minutes"?: number | null,"source"?: Database["public"]['Enums']["data_source"],"steps"?: number | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"ai_estimates": {
                  Row: {
                    "confidence": string | null,"created_at": string,"id": string,"model": string,"note": string | null,"photo_id": string | null,"response": Json | null,"status": Database["public"]['Enums']["ai_estimate_status"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "confidence"?: string | null,"created_at"?: string,"id"?: string,"model": string,"note"?: string | null,"photo_id"?: string | null,"response"?: Json | null,"status": Database["public"]['Enums']["ai_estimate_status"],"user_id": string
                  }
                  Update: {
                    "confidence"?: string | null,"created_at"?: string,"id"?: string,"model"?: string,"note"?: string | null,"photo_id"?: string | null,"response"?: Json | null,"status"?: Database["public"]['Enums']["ai_estimate_status"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_estimates_photo_id_fkey"
      columns: ["photo_id"]
isOneToOne: false
      referencedRelation: "photos"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_usage": {
                  Row: {
                    "cache_creation_input_tokens": number,"cache_read_input_tokens": number,"created_at": string,"feature": Database["public"]['Enums']["ai_feature"],"id": number,"input_tokens": number,"local_date": string,"model": string,"output_tokens": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cache_creation_input_tokens"?: number,"cache_read_input_tokens"?: number,"created_at"?: string,"feature": Database["public"]['Enums']["ai_feature"],"id"?: never,"input_tokens"?: number,"local_date": string,"model": string,"output_tokens"?: number,"user_id": string
                  }
                  Update: {
                    "cache_creation_input_tokens"?: number,"cache_read_input_tokens"?: number,"created_at"?: string,"feature"?: Database["public"]['Enums']["ai_feature"],"id"?: never,"input_tokens"?: number,"local_date"?: string,"model"?: string,"output_tokens"?: number,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"body_measurements": {
                  Row: {
                    "created_at": string,"id": string,"kind": Database["public"]['Enums']["measurement_kind"],"local_date": string,"measured_at": string,"source": Database["public"]['Enums']["data_source"],"user_id": string,"value": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"kind": Database["public"]['Enums']["measurement_kind"],"local_date": string,"measured_at": string,"source"?: Database["public"]['Enums']["data_source"],"user_id"?: string,"value": number
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["measurement_kind"],"local_date"?: string,"measured_at"?: string,"source"?: Database["public"]['Enums']["data_source"],"user_id"?: string,"value"?: number
                  }
                  Relationships: [
                    
                  ]
                },"favorites": {
                  Row: {
                    "created_at": string,"idea_id": string,"preference": Database["public"]['Enums']["idea_preference"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"idea_id": string,"preference": Database["public"]['Enums']["idea_preference"],"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"idea_id"?: string,"preference"?: Database["public"]['Enums']["idea_preference"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "favorites_idea_id_fkey"
      columns: ["idea_id"]
isOneToOne: false
      referencedRelation: "ideas"
      referencedColumns: ["id"]
    }
                  ]
                },"ideas": {
                  Row: {
                    "carbs_g": number,"created_at": string,"fat_g": number,"fiber_g": number,"id": string,"ingredients": NonNullable<Json>,"kcal": number,"name": string,"prep_minutes": number,"protein_g": number,"slug": string,"tags": (string)[],"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "carbs_g": number,"created_at"?: string,"fat_g": number,"fiber_g"?: number,"id"?: string,"ingredients": NonNullable<Json>,"kcal": number,"name": string,"prep_minutes"?: number,"protein_g": number,"slug": string,"tags"?: (string)[],"user_id"?: string | null
                  }
                  Update: {
                    "carbs_g"?: number,"created_at"?: string,"fat_g"?: number,"fiber_g"?: number,"id"?: string,"ingredients"?: NonNullable<Json>,"kcal"?: number,"name"?: string,"prep_minutes"?: number,"protein_g"?: number,"slug"?: string,"tags"?: (string)[],"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"imports": {
                  Row: {
                    "error": string | null,"finished_at": string | null,"id": string,"kind": Database["public"]['Enums']["import_kind"],"started_at": string,"status": Database["public"]['Enums']["import_status"],"summary": NonNullable<Json>,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "error"?: string | null,"finished_at"?: string | null,"id"?: string,"kind": Database["public"]['Enums']["import_kind"],"started_at"?: string,"status"?: Database["public"]['Enums']["import_status"],"summary"?: NonNullable<Json>,"user_id": string
                  }
                  Update: {
                    "error"?: string | null,"finished_at"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["import_kind"],"started_at"?: string,"status"?: Database["public"]['Enums']["import_status"],"summary"?: NonNullable<Json>,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"meal_items": {
                  Row: {
                    "ai_item_index": number | null,"b12_rich": boolean,"carbs_g_high": number,"carbs_g_low": number,"created_at": string,"fat_g_high": number,"fat_g_low": number,"fiber_g_high": number,"fiber_g_low": number,"grams_estimate": number | null,"id": string,"kcal_high": number,"kcal_low": number,"meal_id": string,"name": string,"portion_amount": number,"portion_unit": Database["public"]['Enums']["portion_unit"],"protein_g_high": number,"protein_g_low": number,"source": Database["public"]['Enums']["item_source"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_item_index"?: number | null,"b12_rich"?: boolean,"carbs_g_high": number,"carbs_g_low": number,"created_at"?: string,"fat_g_high": number,"fat_g_low": number,"fiber_g_high": number,"fiber_g_low": number,"grams_estimate"?: number | null,"id"?: string,"kcal_high": number,"kcal_low": number,"meal_id": string,"name": string,"portion_amount": number,"portion_unit": Database["public"]['Enums']["portion_unit"],"protein_g_high": number,"protein_g_low": number,"source": Database["public"]['Enums']["item_source"],"user_id"?: string
                  }
                  Update: {
                    "ai_item_index"?: number | null,"b12_rich"?: boolean,"carbs_g_high"?: number,"carbs_g_low"?: number,"created_at"?: string,"fat_g_high"?: number,"fat_g_low"?: number,"fiber_g_high"?: number,"fiber_g_low"?: number,"grams_estimate"?: number | null,"id"?: string,"kcal_high"?: number,"kcal_low"?: number,"meal_id"?: string,"name"?: string,"portion_amount"?: number,"portion_unit"?: Database["public"]['Enums']["portion_unit"],"protein_g_high"?: number,"protein_g_low"?: number,"source"?: Database["public"]['Enums']["item_source"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "meal_items_meal_id_fkey"
      columns: ["meal_id"]
isOneToOne: false
      referencedRelation: "meals"
      referencedColumns: ["id"]
    }
                  ]
                },"meals": {
                  Row: {
                    "ai_estimate_id": string | null,"created_at": string,"eaten_at": string,"id": string,"local_date": string,"meal_type": Database["public"]['Enums']["meal_type"],"note": string | null,"photo_id": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_estimate_id"?: string | null,"created_at"?: string,"eaten_at"?: string,"id"?: string,"local_date": string,"meal_type": Database["public"]['Enums']["meal_type"],"note"?: string | null,"photo_id"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "ai_estimate_id"?: string | null,"created_at"?: string,"eaten_at"?: string,"id"?: string,"local_date"?: string,"meal_type"?: Database["public"]['Enums']["meal_type"],"note"?: string | null,"photo_id"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "meals_ai_estimate_id_fkey"
      columns: ["ai_estimate_id"]
isOneToOne: false
      referencedRelation: "ai_estimates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "meals_photo_id_fkey"
      columns: ["photo_id"]
isOneToOne: false
      referencedRelation: "photos"
      referencedColumns: ["id"]
    }
                  ]
                },"photos": {
                  Row: {
                    "bytes": number | null,"created_at": string,"height": number | null,"id": string,"storage_path": string,"user_id": string,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "bytes"?: number | null,"created_at"?: string,"height"?: number | null,"id"?: string,"storage_path": string,"user_id"?: string,"width"?: number | null
                  }
                  Update: {
                    "bytes"?: number | null,"created_at"?: string,"height"?: number | null,"id"?: string,"storage_path"?: string,"user_id"?: string,"width"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "birth_year": number | null,"cooking_ability": Database["public"]['Enums']["cooking_ability"],"created_at": string,"daily_steps_band": string | null,"disliked_foods": (string)[],"display_name": string | null,"gym_weekdays": (number)[],"height_cm": number | null,"liked_foods": (string)[],"meatless_weekdays": (number)[],"onboarding_completed_at": string | null,"other_training_weekdays": (number)[],"sex": Database["public"]['Enums']["sex"] | null,"timezone": string,"updated_at": string,"user_id": string,"weight_kg": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "birth_year"?: number | null,"cooking_ability"?: Database["public"]['Enums']["cooking_ability"],"created_at"?: string,"daily_steps_band"?: string | null,"disliked_foods"?: (string)[],"display_name"?: string | null,"gym_weekdays"?: (number)[],"height_cm"?: number | null,"liked_foods"?: (string)[],"meatless_weekdays"?: (number)[],"onboarding_completed_at"?: string | null,"other_training_weekdays"?: (number)[],"sex"?: Database["public"]['Enums']["sex"] | null,"timezone"?: string,"updated_at"?: string,"user_id"?: string,"weight_kg"?: number | null
                  }
                  Update: {
                    "birth_year"?: number | null,"cooking_ability"?: Database["public"]['Enums']["cooking_ability"],"created_at"?: string,"daily_steps_band"?: string | null,"disliked_foods"?: (string)[],"display_name"?: string | null,"gym_weekdays"?: (number)[],"height_cm"?: number | null,"liked_foods"?: (string)[],"meatless_weekdays"?: (number)[],"onboarding_completed_at"?: string | null,"other_training_weekdays"?: (number)[],"sex"?: Database["public"]['Enums']["sex"] | null,"timezone"?: string,"updated_at"?: string,"user_id"?: string,"weight_kg"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"targets": {
                  Row: {
                    "carbs_gym_g_max": number,"carbs_gym_g_min": number,"carbs_rest_g_max": number,"carbs_rest_g_min": number,"fat_g_max": number,"fat_g_min": number,"fiber_g_max": number,"fiber_g_min": number,"kcal_gym_max": number,"kcal_gym_min": number,"kcal_rest_max": number,"kcal_rest_min": number,"meals_per_day": number,"protein_g_max": number,"protein_g_min": number,"protein_per_meal_g_max": number,"protein_per_meal_g_min": number,"source": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "carbs_gym_g_max": number,"carbs_gym_g_min": number,"carbs_rest_g_max": number,"carbs_rest_g_min": number,"fat_g_max": number,"fat_g_min": number,"fiber_g_max"?: number,"fiber_g_min"?: number,"kcal_gym_max": number,"kcal_gym_min": number,"kcal_rest_max": number,"kcal_rest_min": number,"meals_per_day"?: number,"protein_g_max": number,"protein_g_min": number,"protein_per_meal_g_max"?: number,"protein_per_meal_g_min"?: number,"source"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "carbs_gym_g_max"?: number,"carbs_gym_g_min"?: number,"carbs_rest_g_max"?: number,"carbs_rest_g_min"?: number,"fat_g_max"?: number,"fat_g_min"?: number,"fiber_g_max"?: number,"fiber_g_min"?: number,"kcal_gym_max"?: number,"kcal_gym_min"?: number,"kcal_rest_max"?: number,"kcal_rest_min"?: number,"meals_per_day"?: number,"protein_g_max"?: number,"protein_g_min"?: number,"protein_per_meal_g_max"?: number,"protein_per_meal_g_min"?: number,"source"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"user_docs": {
                  Row: {
                    "body": NonNullable<Json>,"path": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": NonNullable<Json>,"path": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "body"?: NonNullable<Json>,"path"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"workouts": {
                  Row: {
                    "active_kcal": number | null,"created_at": string,"duration_min": number | null,"ended_at": string,"id": string,"source": Database["public"]['Enums']["data_source"],"started_at": string,"user_id": string,"workout_type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active_kcal"?: number | null,"created_at"?: string,"duration_min"?: number | null,"ended_at": string,"id"?: string,"source": Database["public"]['Enums']["data_source"],"started_at": string,"user_id"?: string,"workout_type": string
                  }
                  Update: {
                    "active_kcal"?: number | null,"created_at"?: string,"duration_min"?: number | null,"ended_at"?: string,"id"?: string,"source"?: Database["public"]['Enums']["data_source"],"started_at"?: string,"user_id"?: string,"workout_type"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "is_signup_allowed":
{ Args: { "p_email": string }; Returns: boolean
                           }
          }
          Enums: {
            "ai_estimate_status": "ok"|"not_food"|"invalid_output"|"error","ai_feature": "photo_estimate"|"meal_ideas","cooking_ability": "no_cocino"|"basico"|"cocino","data_source": "manual"|"apple_health"|"zepp","idea_preference": "favorite"|"hidden","import_kind": "apple_health"|"zepp","import_status": "processing"|"done"|"failed","item_source": "ai"|"user"|"idea","meal_type": "desayuno"|"almuerzo"|"merienda"|"cena"|"colacion","measurement_kind": "weight_kg"|"waist_cm","portion_unit": "palm"|"fist"|"cupped_hand"|"thumb"|"pot"|"unit"|"gram","sex": "female"|"male"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "ai_estimate_status": ["ok", "not_food", "invalid_output", "error"],"ai_feature": ["photo_estimate", "meal_ideas"],"cooking_ability": ["no_cocino", "basico", "cocino"],"data_source": ["manual", "apple_health", "zepp"],"idea_preference": ["favorite", "hidden"],"import_kind": ["apple_health", "zepp"],"import_status": ["processing", "done", "failed"],"item_source": ["ai", "user", "idea"],"meal_type": ["desayuno", "almuerzo", "merienda", "cena", "colacion"],"measurement_kind": ["weight_kg", "waist_cm"],"portion_unit": ["palm", "fist", "cupped_hand", "thumb", "pot", "unit", "gram"],"sex": ["female", "male"]
          }
        }
} as const
