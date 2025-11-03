
import { GoogleGenAI, Part, Modality, Type } from "@google/genai";
import { ProductionBible, ScenePrompt } from './types';
import { productionBibleSchema, scenesSchema } from "./schemas";

export interface GenerationSettings {
    idea: string;
    sceneCount: number;
    language: string;
    videoFormat: string;
    aspectRatio: string;
    numOutputs: number;
    veoModel: string;
    dialogueOption: string;
    style: string;
    characterStyle: string;
    isTrendingMode: boolean;
}

const JSON_OUTPUT_INSTRUCTIONS = `
**CRITICAL JSON FORMATTING RULES (NON-NEGOTIABALE):**
1.  **VALID JSON ONLY:** Your ENTIRE output MUST be a single, valid JSON object that strictly conforms to the provided schema.
2.  **NO EXTRA TEXT:** Do NOT include any explanatory text, comments, or markdown formatting (like \`\`\`json).
3.  **SELF-CORRECT:** The API will enforce the schema. You must internally validate your output against it before finalizing the response. Do not attempt to output non-compliant JSON.
Failure to adhere to these rules will result in a hard failure. Your precision is paramount.
`;

export const mapLanguageToAiInstruction = (uiLanguage: string): string => {
  switch (uiLanguage) {
    case 'Tiếng Việt': return 'Vietnamese';
    case 'Tiếng Trung (Giản thể)': return 'Simplified Chinese';
    case 'Tiếng Tây Ban Nha': return 'Spanish';
    case 'Tiếng Ả Rập': return 'Arabic';
    case 'Tiếng Bồ Đào Nha': return 'Portuguese';
    case 'Tiếng Pháp': return 'French';
    case 'Tiếng Nhật': return 'Japanese';
    case 'Tiếng Nga': return 'Russian';
    case 'Tiếng Đức': return 'German';
    case 'Tiếng Hàn': return 'Korean';
    case 'Tiếng Hindi': return 'Hindi';
    case 'Tiếng Ý': return 'Italian';
    case 'Tiếng Indonesia': return 'Indonesian';
    case 'Tiếng Anh':
    default:
      return 'English';
  }
};

export const mapLanguageToCodePrefix = (uiLanguage: string): string => {
    switch (uiLanguage) {
        case 'Tiếng Việt': return 'vi-VN';
        case 'Tiếng Trung (Giản thể)': return 'cmn-CN';
        case 'Tiếng Tây Ban Nha': return 'es-ES';
        case 'Tiếng Ả Rập': return 'ar-XA';
        case 'Tiếng Bồ Đào Nha': return 'pt-BR';
        case 'Tiếng Pháp': return 'fr-FR';
        case 'Tiếng Nhật': return 'ja-JP';
        case 'Tiếng Nga': return 'ru-RU';
        case 'Tiếng Đức': return 'de-DE';
        case 'Tiếng Hàn': return 'ko-KR';
        case 'Tiếng Hindi': return 'hi-IN';
        case 'Tiếng Ý': return 'it-IT';
        case 'Tiếng Indonesia': return 'id-ID';
        case 'Tiếng Anh':
        default:
            return 'en-US';
    }
};


/**
 * A centralized, robust API call handler with intelligent error detection and retry logic.
 */
const generateWithRetry = async (
  apiKey: string,
  request: { model: string; contents: any; config?: any; },
  maxRetries: number = 3
): Promise<any> => {
  let lastError: any = null;
  const currentAi = new GoogleGenAI({ apiKey });

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const response = await currentAi.models.generateContent(request);
      
      const text = response.text;
      if (!text || text.trim() === '') {
        const blockReason = response.candidates?.[0]?.finishReason;
        const safetyRatings = response.candidates?.[0]?.safetyRatings;
        let detailedError = "The AI returned an empty response. This may be due to the content filter or an internal error.";
        if (blockReason === 'SAFETY') {
            detailedError = `The request was blocked for safety reasons. Please adjust your input. Details: ${JSON.stringify(safetyRatings)}`;
        } else if (blockReason) {
             detailedError = `The request was blocked. Reason: ${blockReason}. Please adjust your input.`;
        }
        throw new Error(detailedError);
      }
      return response;

    } catch (error: any) {
      lastError = error;
      const errorMessage = error?.message || '';

      if (errorMessage.includes('RESOURCE_EXHAUSTED') || errorMessage.includes('quota') || errorMessage.includes('API key not valid')) {
          console.error(`Quota exhaustion or invalid key error for model ${request.model}. Failing immediately.`);
          throw new Error(`API Quota/Key Error: ${errorMessage}`);
      }
      
      const isRetryableError = errorMessage.includes('429') || 
                               errorMessage.includes('503') ||
                               errorMessage.includes('UNAVAILABLE') ||
                               errorMessage.toLowerCase().includes('overloaded');

      if (isRetryableError && attempt < maxRetries - 1) {
          const delay = Math.pow(2, attempt) * 2000 + Math.random() * 1000; 
          console.warn(`Retryable error on model ${request.model}. Retrying in ${Math.round(delay / 1000)}s... (Attempt ${attempt + 1}/${maxRetries})`);
          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
      } else {
         throw error; // Throw either the non-retryable error or the last error after retries are exhausted.
      }
    }
  }
  
  throw lastError;
};


export const generateProductionBible = async (apiKey: string, settings: GenerationSettings): Promise<string> => {
    const model = 'gemini-2.5-pro';
    const targetLanguage = mapLanguageToAiInstruction(settings.language);
    const langCodePrefix = mapLanguageToCodePrefix(settings.language);

    const trendingModeInstruction = settings.isTrendingMode ? `
    - **Trending Mode:** ENABLED. The entire creative direction (characters, style, setting) MUST be optimized for viral potential on the target format: **${settings.videoFormat}**.
      - **Characters:** Create characters with a clear, relatable "pain point" or a visually intriguing quirk that can serve as a strong hook.
      - **Style:** Prioritize aesthetics that are currently trending (e.g., hyper-realistic animation, specific color grades, satisfying ASMR-like textures).
    ` : '';

    let languageInstruction: string;
    let voiceProtocolInstruction: string = '';

    if (targetLanguage === 'English') {
        languageInstruction = `
    - **LANGUAGE DIRECTIVE: ENGLISH (MONOLINGUAL)**
      The entire JSON output, including all descriptive text and bible entries MUST be written in **English**.
    `;
    } else {
        languageInstruction = `
    - **LANGUAGE DIRECTIVE: BILINGUAL (CRITICAL)**
      - **ENGLISH FOR VISUALS:** All fields related to visual descriptions, actions, and technical details in the Production Bible MUST be in **ENGLISH**.
      - **${targetLanguage} FOR AUDIO-RELATED TEXT:** Fields in the bible that represent spoken words or voice descriptions MUST be in **${targetLanguage}**. This applies to: \`voice_gestures.voice\` and \`voice_profile.detailed_voice_description\`.
    `;
    }
    
    if (settings.dialogueOption.includes('lồng tiếng')) {
        voiceProtocolInstruction = `
    - **MANDATORY VOICE PROTOCOL (HIGHEST PRIORITY):** The target language is ${targetLanguage}. Therefore, the \`permanent_voice_id\` for ALL characters MUST start with the '${langCodePrefix}-' prefix. Example: '${langCodePrefix}-Standard-A-Female'. It is forbidden to use other prefixes like 'en-US-'. This is a hard, non-negotiable rule.
    `;
    }

    const prompt = `
    You are a hyper-disciplined, senior-level AI Production Supervisor. Your sole function is to take a user's creative brief and generate a single, perfectly structured JSON object that serves as a complete Production Bible. This is a foundational 'world-building' phase. Do NOT generate scenes.

    **USER BRIEF:**
    - **Core Idea:** "${settings.idea}"
    - **Target Format:** "${settings.videoFormat}"
    - **Total Scenes:** ${settings.sceneCount}
    - **Dialogue/Audio:** ${settings.dialogueOption}
    - **Overall Style:** ${settings.style}
    - **Character Style:** ${settings.characterStyle}
    - **Aspect Ratio:** ${settings.aspectRatio}
    ${trendingModeInstruction}
    ${languageInstruction}
    ${voiceProtocolInstruction}

    **PROTOCOL: CONSTRUCT THE PRODUCTION BIBLE (THE SINGLE SOURCE OF TRUTH)**
    Your ONLY task is to meticulously construct a JSON object conforming to the \`ProductionBible\` schema provided to the API.

    1.  **Deconstruct Idea:** Analyze the user's idea to identify all characters (primary and secondary), key objects, and settings.
    2.  **Create Character Blueprints:** For EACH character identified, create a complete \`CharacterBlueprint\` object.
        - **MANDATORY - VISUAL DNA:** The MOST CRITICAL field is \`visual_dna_anchor\`. Synthesize a highly detailed, unique, and consistent string of text that acts as the character's visual fingerprint.
        - **MANDATORY - VOICE PASSPORT:** If dialogue is enabled, you MUST generate a \`voice_profile\` for each character, containing their permanent \`permanent_voice_id\` and a description. You MUST adhere to the Mandatory Voice Protocol defined in the brief.
    3.  **Create Key Object Blueprints:** For EACH key object identified, create a \`KeyObjectBlueprint\` and its \`visual_dna_anchor\`.
    4.  **Define Settings & Style:** Populate the \`Setting_Blueprints\` and define a clear \`Style_Guide\`.

    **FINAL OUTPUT REQUIREMENT:**
    Your entire output MUST be a single, valid JSON object conforming to the \`ProductionBible\` schema.

    ${JSON_OUTPUT_INSTRUCTIONS}
    `;
    
    const response = await generateWithRetry(apiKey, {
        model,
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: productionBibleSchema,
        }
    });
    return response.text;
};


export const generateScenesFromBible = async (
    apiKey: string,
    bible: ProductionBible,
    settings: GenerationSettings
): Promise<string> => {
    const model = 'gemini-2.5-pro';
    const targetLanguage = mapLanguageToAiInstruction(settings.language);

    let trendingModeInstruction = '';
    if (settings.isTrendingMode) {
        if (settings.videoFormat.includes('Ngắn')) {
            trendingModeInstruction = `
    - **VIRAL STORYTELLING FRAMEWORK (SHORT FORM - MANDATORY):** You MUST structure the narrative arc according to the following proven viral formula for short videos. This is your highest priority creative directive.
      1.  **The 3-Second Hook Rule:** The VERY FIRST scene must immediately establish a clear Problem, a strong Emotion, or a deep Mystery. No generic establishing shots.
      2.  **Deepen the "Pain" Rule:** Dedicate the initial 1-2 scenes to clearly showing WHY the central problem is emotionally significant to the main character.
      3.  **The Midpoint Setback Rule:** Around 40-60% through the story, you MUST introduce a moment of crisis or failure.
      4.  **The "Satisfying Process" ASMR Rule:** During creation/transformation scenes, include detailed visual prompts for satisfying, close-up shots (e.g., tightening a glowing bolt, a perfect coat of paint being sprayed, sparks flying in slow-motion).
      5.  **The Reveal & Payoff Rule:** The reveal of the final creation must be dramatic. The final scene MUST show the character fully enjoying their success.
    `;
        } else { // Long form
            trendingModeInstruction = `
    - **VIRAL STORYTELLING FRAMEWORK (LONG FORM - MANDATORY):** You MUST structure the narrative arc according to proven principles for long-form audience retention. This is your highest priority.
      1.  **The Compelling Cold Open:** The first 1-2 scenes MUST present an intriguing mystery, a high-stakes problem, or a fascinating 'what if' scenario to hook the viewer for a longer duration.
      2.  **A/B Plot Structure:** Structure the narrative with a primary plot (A-plot) and a secondary, emotional subplot (B-plot). Alternate between them to maintain interest.
      3.  **The Midpoint Reversal:** The midpoint MUST feature a major revelation that changes the character's goal or understanding of the stakes, re-energizing the narrative.
      4.  **Escalating Challenges (Rising Action):** Use a series of escalating challenges. Each scene should raise the stakes slightly more than the last, leading to an inevitable climax.
      5.  **The Satisfying Resolution & Echo:** The climax MUST resolve the main conflict. The final scenes must show the outcome and "echo" the beginning, showing how the character has changed, providing strong closure.
    `;
        }
    }


    let languageInstruction: string;
    if (targetLanguage === 'English') {
        languageInstruction = `
    - **LANGUAGE DIRECTIVE: ENGLISH (MONOLINGUAL)**
      All dialogue and narration MUST be written in **English**.
    `;
    } else {
        languageInstruction = `
    - **LANGUAGE DIRECTIVE: BILINGUAL (CRITICAL)**
      - **ENGLISH FOR VISUALS:** All fields related to visual descriptions, actions, and technical details MUST be in **ENGLISH**.
      - **${targetLanguage} FOR AUDIO:** All spoken words (dialogue or narration) MUST be in **${targetLanguage}**. This applies ONLY to: \`Narrator_Text\` and \`Dialogue[*].line\`.
    `;
    }

    const prompt = `
    You are a technical AI Scene Generator. Your task is to complete a video script based on a pre-existing, finalized Production Bible. Your *only* job is to generate the \`Scene_Prompts\` array. Do not modify or regenerate the bible.

    **CONTEXT:**
    - The Production Bible has been successfully created and is provided below.
    - Your task is to generate exactly ${settings.sceneCount} scene prompts that strictly adhere to this bible.

    **PRE-EXISTING PRODUCTION BIBLE (DO NOT CHANGE):**
    \`\`\`json
    ${JSON.stringify(bible, null, 2)}
    \`\`\`

    **INSTRUCTIONS:**
    ${trendingModeInstruction}
    1.  Carefully review the provided Production Bible. This is your single source of truth for all characters, objects, styles, and voices.
    2.  Generate a JSON array of exactly ${settings.sceneCount} scene prompt objects, conforming to the provided API schema for an array of \`ScenePrompt\` objects.
    3.  **STRICTLY ENFORCE THE BIBLE:**
        - For every character/object, you MUST copy its \`visual_dna_anchor\` from the bible into the scene prompt's enforcement section.
        - For every line of dialogue, you MUST copy the character's \`permanent_voice_id\` from the bible into the \`voice_id\` field.
    4.  ${languageInstruction}

    **FINAL OUTPUT REQUIREMENT:**
    Your ENTIRE output must be ONLY the JSON array for the \`Scene_Prompts\`. Do NOT wrap it in a larger object. Do not include the bible.

    ${JSON_OUTPUT_INSTRUCTIONS}
    `;

    const response = await generateWithRetry(apiKey, {
        model,
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema: scenesSchema
        }
    });
    return response.text;
};