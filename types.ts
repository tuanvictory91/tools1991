
export interface VisualLockdownProtocol {
  rendering_engine_hint: string;
  character_model_adherence: 'strict_replication_required';
  style_consistency_mandate: 'enforced_frame_to_frame';
  color_grading_lut_hint: string;
  lighting_model: string;
}

export interface CharacterEnforcementDetail {
  character_id: string;
  visual_dna_anchor: string; // COPIED from the character's bible blueprint.
  action: string; // Describes ONLY what the character is doing, wearing, and their expression.
}

export interface ObjectEnforcementDetail {
  object_name: string;
  visual_dna_anchor: string; // COPIED from the object's bible blueprint.
  action?: string;
}

export interface VeoPromptDetails {
  '0_Scene_Number': number;
  '1_Duration_Seconds': number;
  '1.5_Visual_DNA_Anchor'?: string; 
  '2_Style_Reference': string;
  '3_Character_Enforcement': CharacterEnforcementDetail[];
  '3.5_Object_Enforcement'?: ObjectEnforcementDetail[];
  '4_Main_Action': string;
  '5_Setting_Description': string;
  '6_Camera_Shot_Type': string;
  '7_Camera_Movement': string;
  '8_Lighting': string;
  '9_Color_Palette': string;
  '10_Audio_VO': {
    audio_style: 'with-vo' | 'with-sfx-no-vo' | 'music-only';
    Music_Description: string;
    SFX_Description: string;
    Narrator_Text?: string;
    Dialogue?: {
        character_id: string;
        line: string;
        voice_id: string; // REPLACED voice_description_hint
    }[];
  };
  '11_Scene_Linkage': {
      previous_scene_id: string;
      description: string;
  };
  '12_Veo_Specific_Instructions'?: string;
  '13_Visual_Lockdown_Protocol'?: VisualLockdownProtocol;
}


export interface ScenePrompt {
  Scene_ID: string;
  Scene_Title: string;
  Veo_Prompt_Details: VeoPromptDetails;
}

// New detailed Character Bible structure based on user template
export interface CharacterBlueprint {
  character_id: string;
  visual_dna_anchor?: string; // New field for the visual identity vector
  basic_info: {
    full_name: string;
    nickname: string;
    role: string;
    age: number | string;
    occupation: string;
  };
  physical_attributes: {
    height_cm: number | string;
    weight_kg: number | string;
    body_type: string;
    posture: string;
  };
  facial_features: {
    face_shape: string;
    skin_tone: string;
    skin_details: string;
    eyes: {
      color: string;
      shape: string;
    };
    nose: string;
    lips: string;
    distinguishing_marks: string[];
    // Removed eyebrows and added more flexible fields
    mouth?: string;
    ears?: string;
  };
  hair: {
    color: string;
    style: string;
    thickness: string;
    texture: string;
  };
  voice_gestures: {
    voice: string;
    characteristic_gestures: string[];
  };
  voice_profile?: { // NEW: Permanent Voice Passport
      permanent_voice_id: string; // e.g., 'vi-VN-Standard-A-Female-Mature'
      detailed_voice_description: string; // e.g., 'A warm, mature female voice, suitable for a mother character.'
  };
  fashion_style: {
    work: string[];
    casual: string[];
    accessories: string[];
  };
}


export interface KeyObjectBlueprint {
  Object_Name: string;
  Detailed_Description: string;
  visual_dna_anchor?: string; // NEW: Visual anchor for object consistency
}

export interface SettingBlueprint {
  Setting_Name: string;
  Detailed_Description: string;
}

export interface ProductionBible {
  Character_Blueprints: CharacterBlueprint[];
  Key_Object_Blueprints: KeyObjectBlueprint[];
  Setting_Blueprints: SettingBlueprint[];
  Style_Guide: string;
  Audio_Direction: string;
  Relationships: string; // FIX: Changed from object to string to match the schema
  consistency_protocol?: {
    checkpoints: number[];
    auto_correction: string;
    drift_detection: string;
  };
}

export interface FullJsonResponse extends ProductionBible {
  Total_Scenes_Requested: number;
  Production_Language: string;
  Scene_Prompts: ScenePrompt[];
}

// FIX: Added missing types for CharacterInput, KeyObjectInput, and DraftBible used in geminiService.ts.
// These types represent UI-side data structures before they are fully compiled into the final bible.
export interface CharacterInput {
  id: string;
  bible: CharacterBlueprint;
  image?: {
    base64: string;
    mimeType: string;
  };
}

export interface KeyObjectInput {
  id: string;
  bible: KeyObjectBlueprint;
  image?: {
    base64: string;
    mimeType: string;
  };
}

/**
 * A work-in-progress bible, used before the final JSON is assembled.
 * It uses CharacterInput/KeyObjectInput which can hold temporary UI-side data like uploaded images.
 */
export interface DraftBible {
  characters: CharacterInput[];
  keyObjects: KeyObjectInput[];
  settings: SettingBlueprint[];
  styleGuide: string;
  audioDirection: string;
  relationships: string; // FIX: Changed from object to string to match the schema
}
