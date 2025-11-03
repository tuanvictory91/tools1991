import { Type } from '@google/genai';

// Sub-schemas for CharacterBlueprint
const characterBasicInfoSchema = {
    type: Type.OBJECT,
    properties: {
        full_name: { type: Type.STRING },
        nickname: { type: Type.STRING },
        role: { type: Type.STRING },
        age: { type: [Type.NUMBER, Type.STRING] },
        occupation: { type: Type.STRING },
    },
    required: ['full_name', 'role', 'age', 'occupation']
};

const characterPhysicalAttributesSchema = {
    type: Type.OBJECT,
    properties: {
        height_cm: { type: [Type.NUMBER, Type.STRING] },
        weight_kg: { type: [Type.NUMBER, Type.STRING] },
        body_type: { type: Type.STRING },
        posture: { type: Type.STRING },
    },
    required: ['body_type']
};

const characterFacialFeaturesSchema = {
    type: Type.OBJECT,
    properties: {
        face_shape: { type: Type.STRING },
        skin_tone: { type: Type.STRING },
        skin_details: { type: Type.STRING },
        eyes: {
            type: Type.OBJECT,
            properties: {
                color: { type: Type.STRING },
                shape: { type: Type.STRING },
            },
            required: ['color', 'shape']
        },
        nose: { type: Type.STRING },
        lips: { type: Type.STRING },
        distinguishing_marks: { type: Type.ARRAY, items: { type: Type.STRING } },
        mouth: { type: Type.STRING },
        ears: { type: Type.STRING },
    },
    required: ['face_shape', 'skin_tone', 'eyes']
};

const characterHairSchema = {
    type: Type.OBJECT,
    properties: {
        color: { type: Type.STRING },
        style: { type: Type.STRING },
        thickness: { type: Type.STRING },
        texture: { type: Type.STRING },
    },
    required: ['color', 'style']
};

const characterVoiceGesturesSchema = {
    type: Type.OBJECT,
    properties: {
        voice: { type: Type.STRING },
        characteristic_gestures: { type: Type.ARRAY, items: { type: Type.STRING } },
    },
    required: ['voice']
};

const characterVoiceProfileSchema = {
    type: Type.OBJECT,
    properties: {
        permanent_voice_id: { type: Type.STRING, description: "e.g., 'vi-VN-Standard-A-Female-Mature'" },
        detailed_voice_description: { type: Type.STRING, description: "e.g., 'A warm, mature female voice, suitable for a mother character.'" },
    },
    required: ['permanent_voice_id', 'detailed_voice_description']
};

const characterFashionStyleSchema = {
    type: Type.OBJECT,
    properties: {
        work: { type: Type.ARRAY, items: { type: Type.STRING } },
        casual: { type: Type.ARRAY, items: { type: Type.STRING } },
        accessories: { type: Type.ARRAY, items: { type: Type.STRING } },
    },
};

const characterBlueprintSchema = {
    type: Type.OBJECT,
    properties: {
        character_id: { type: Type.STRING },
        visual_dna_anchor: { type: Type.STRING, description: "The critical visual fingerprint for the character." },
        basic_info: characterBasicInfoSchema,
        physical_attributes: characterPhysicalAttributesSchema,
        facial_features: characterFacialFeaturesSchema,
        hair: characterHairSchema,
        voice_gestures: characterVoiceGesturesSchema,
        voice_profile: characterVoiceProfileSchema,
        fashion_style: characterFashionStyleSchema,
    },
    required: ['character_id', 'visual_dna_anchor', 'basic_info', 'physical_attributes', 'facial_features', 'hair', 'voice_gestures']
};

// Schemas for other ProductionBible components
const keyObjectBlueprintSchema = {
    type: Type.OBJECT,
    properties: {
        Object_Name: { type: Type.STRING },
        Detailed_Description: { type: Type.STRING },
        visual_dna_anchor: { type: Type.STRING, description: "Visual fingerprint for the object." },
    },
    required: ['Object_Name', 'Detailed_Description', 'visual_dna_anchor']
};

const settingBlueprintSchema = {
    type: Type.OBJECT,
    properties: {
        Setting_Name: { type: Type.STRING },
        Detailed_Description: { type: Type.STRING },
    },
    required: ['Setting_Name', 'Detailed_Description']
};

// Main ProductionBible Schema
export const productionBibleSchema = {
    type: Type.OBJECT,
    properties: {
        Character_Blueprints: { type: Type.ARRAY, items: characterBlueprintSchema },
        Key_Object_Blueprints: { type: Type.ARRAY, items: keyObjectBlueprintSchema },
        Setting_Blueprints: { type: Type.ARRAY, items: settingBlueprintSchema },
        Style_Guide: { type: Type.STRING },
        Audio_Direction: { type: Type.STRING },
        Relationships: { type: Type.STRING, description: "A textual summary of the key relationships between characters." },
        consistency_protocol: {
            type: Type.OBJECT,
            properties: {
                checkpoints: { type: Type.ARRAY, items: { type: Type.NUMBER } },
                auto_correction: { type: Type.STRING },
                drift_detection: { type: Type.STRING },
            }
        },
    },
    required: ['Character_Blueprints', 'Key_Object_Blueprints', 'Setting_Blueprints', 'Style_Guide', 'Audio_Direction', 'Relationships']
};

// Schemas for ScenePrompt and its details
const visualLockdownProtocolSchema = {
    type: Type.OBJECT,
    properties: {
        rendering_engine_hint: { type: Type.STRING },
        character_model_adherence: { type: Type.STRING, enum: ['strict_replication_required'] },
        style_consistency_mandate: { type: Type.STRING, enum: ['enforced_frame_to_frame'] },
        color_grading_lut_hint: { type: Type.STRING },
        lighting_model: { type: Type.STRING },
    },
    required: ['rendering_engine_hint', 'character_model_adherence', 'style_consistency_mandate', 'color_grading_lut_hint', 'lighting_model']
};

const characterEnforcementDetailSchema = {
    type: Type.OBJECT,
    properties: {
        character_id: { type: Type.STRING },
        visual_dna_anchor: { type: Type.STRING },
        action: { type: Type.STRING },
    },
    required: ['character_id', 'visual_dna_anchor', 'action']
};

const objectEnforcementDetailSchema = {
    type: Type.OBJECT,
    properties: {
        object_name: { type: Type.STRING },
        visual_dna_anchor: { type: Type.STRING },
        action: { type: Type.STRING },
    },
    required: ['object_name', 'visual_dna_anchor']
};

const veoPromptDetailsSchema = {
    type: Type.OBJECT,
    properties: {
        '0_Scene_Number': { type: Type.NUMBER },
        '1_Duration_Seconds': { type: Type.NUMBER },
        '1.5_Visual_DNA_Anchor': { type: Type.STRING },
        '2_Style_Reference': { type: Type.STRING },
        '3_Character_Enforcement': { type: Type.ARRAY, items: characterEnforcementDetailSchema },
        '3.5_Object_Enforcement': { type: Type.ARRAY, items: objectEnforcementDetailSchema },
        '4_Main_Action': { type: Type.STRING },
        '5_Setting_Description': { type: Type.STRING },
        '6_Camera_Shot_Type': { type: Type.STRING },
        '7_Camera_Movement': { type: Type.STRING },
        '8_Lighting': { type: Type.STRING },
        '9_Color_Palette': { type: Type.STRING },
        '10_Audio_VO': {
            type: Type.OBJECT,
            properties: {
                audio_style: { type: Type.STRING, enum: ['with-vo', 'with-sfx-no-vo', 'music-only'] },
                Music_Description: { type: Type.STRING },
                SFX_Description: { type: Type.STRING },
                Narrator_Text: { type: Type.STRING },
                Dialogue: {
                    type: Type.ARRAY,
                    items: {
                        type: Type.OBJECT,
                        properties: {
                            character_id: { type: Type.STRING },
                            line: { type: Type.STRING },
                            voice_id: { type: Type.STRING },
                        },
                        required: ['character_id', 'line', 'voice_id']
                    }
                },
            },
            required: ['audio_style', 'Music_Description', 'SFX_Description']
        },
        '11_Scene_Linkage': {
            type: Type.OBJECT,
            properties: {
                previous_scene_id: { type: Type.STRING },
                description: { type: Type.STRING },
            },
            required: ['previous_scene_id', 'description']
        },
        '12_Veo_Specific_Instructions': { type: Type.STRING },
        '13_Visual_Lockdown_Protocol': visualLockdownProtocolSchema,
    },
    required: [
        '0_Scene_Number', '1_Duration_Seconds', '2_Style_Reference', '3_Character_Enforcement',
        '4_Main_Action', '5_Setting_Description', '6_Camera_Shot_Type', '7_Camera_Movement',
        '8_Lighting', '9_Color_Palette', '10_Audio_VO', '11_Scene_Linkage'
    ]
};

const scenePromptSchema = {
    type: Type.OBJECT,
    properties: {
        Scene_ID: { type: Type.STRING },
        Scene_Title: { type: Type.STRING },
        Veo_Prompt_Details: veoPromptDetailsSchema,
    },
    required: ['Scene_ID', 'Scene_Title', 'Veo_Prompt_Details']
};

export const scenesSchema = {
    type: Type.ARRAY,
    items: scenePromptSchema,
};