
import { GoogleGenAI } from "@google/genai";
import { GameState, Language } from "./types";

const languageNames: Record<Language, string> = {
  en: "English", ko: "Korean", ru: "Russian", es: "Spanish", ja: "Japanese", zh: "Chinese"
};

// Generate high-quality narrative using Gemini 3 Flash for speed.
export const generateNarrative = async (state: GameState, userInput: string): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  // Switched to flash-preview for significantly faster loading times while maintaining good quality
  const model = 'gemini-3-flash-preview';
  
  const currentLang = languageNames[state.language];

  const systemInstruction = `
    Act as a master storyteller for a high-end Hogwarts Visual Novel game. 
    Your style must be deeply immersive, whimsical, and distinctly British, reminiscent of the classic books. 
    Use archaic flair, rich descriptions of magic (e.g., "sparks of violent violet", "the scent of burning parchment"), and atmospheric details.

    LANGUAGE MANDATE (CRITICAL): 
    Every single word of your narrative, dialogue, and choices MUST be in ${currentLang}. 
    Do NOT use English words or phrases unless they are technical system tags.

    PROSE GUIDELINES:
    - NO MARKDOWN: Never use "**" or "__" or any other markdown symbols in the final text.
    - NO BRACKETS IN OUTPUT: Do not include characters like '[' or ']' in the readable narrative or choices. Use them ONLY for system tags like [LOCATION: ...].
    - HTML FORMATTING ONLY: Use <b>bold</b>, <i>italic</i>, and <u>underlined</u> only for emphasis within the narrative.
    - AMBER VIBE: The tone should be warm, mysterious, and magical.

    ONBOARDING & SORTING:
    - First Turn (history empty): Describe the arrival of the letter in great detail—the weight of the parchment, the hoot of the owl. You MUST end this first turn by providing EXACTLY 4 Era choices.
    - Setup Era: Present era choices clearly.
    - Sorting Hat: When the sorting occurs, use the tag: [SET_HOUSE: HouseName].
    - Finalizing Onboarding: Once the player has confirmed their identity and era, use the tag [START_GAME] to transition to the main simulation.

    HOUSE POINTS & STATS:
    - Award/deduct points frequently for flavor using [POINTS: HouseName | Amount].

    CHOICE FORMATTING:
    - You MUST provide EXACTLY 4 choices in this format:
      a. [Choice text without brackets in ${currentLang}]
      b. [Choice text without brackets in ${currentLang}]
      c. [Choice text without brackets in ${currentLang}]
      d. [Choice text without brackets in ${currentLang}]

    TAGGING (MANDATORY):
    Always include [LOCATION: English Name] at the start of every response. 
    Other tags: [POINTS: House | Amount], [SET_HOUSE: HouseName], [SUMMARY: Title | Description], [START_GAME].
  `;

  const prompt = state.history.length === 0 
    ? `The tale begins in ${currentLang}. The owl arrives with the heavy parchment letter. Describe the wax seal and the emerald ink. 
       Then, ask the player to choose their Era from these 4 options (include brief descriptions for each):
       1. 1890s (The Victorian Golden Age: Ancient Magic & Goblin Rebellions)
       2. 1970s (The Marauders Era: James, Lily, Snape & The First Rise of Voldemort)
       3. 1990s (The Boy Who Lived: The Return of Darkness & Harry's Years)
       4. 2020s (The New Age: A Modern Mystery & The Next Generation)
       
       Ensure the descriptions are atmospheric and in ${currentLang}.`
    : `User input: ${userInput}. Continue the visual novel story in ${currentLang}. Current House: ${state.house}. Current Era: ${state.era}. Use HTML tags for magical emphasis and avoid all markdown characters. Always provide 4 distinct choices.`;

  const response = await ai.models.generateContent({
    model,
    contents: [...state.history, { role: 'user', parts: [{ text: prompt }] }],
    config: { 
      systemInstruction, 
      temperature: 0.8, // Slightly reduced for faster/more focused generation
      topP: 0.95
    },
  });

  return response.text || "...";
};

// Generate scene images with an amber/cinematic filter.
export const generateSceneImage = async (prompt: string): Promise<string | undefined> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [{ text: `A high-end cinematic visual novel background of ${prompt}. Hogwarts world, warm amber lighting, mystery and magic atmosphere, 4k painting, no text, moody, fantasy art.` }],
      },
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) return `data:image/png;base64,${part.inlineData.data}`;
    }
  } catch (error) {}
  return undefined;
};

// Generate vintage map sketches.
export const generateMapSketch = async (location: string): Promise<string | undefined> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [{ text: `A vintage, ancient marauder's map style ink sketch of ${location} in Hogwarts. Top down floor plan view, sepia parchment paper background, complex black ink lines, magical footprints, detailed, old paper texture.` }],
      },
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) return `data:image/png;base64,${part.inlineData.data}`;
    }
  } catch (error) {}
  return undefined;
};
