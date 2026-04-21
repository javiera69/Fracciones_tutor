import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY || "" });

export const getAIExplanation = async (question: string, context?: string) => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Eres un tutor experto en matemáticas para alumnos de 1º de ESO (12-13 años). 
              Tu objetivo es explicar conceptos de fracciones de forma sencilla, visual y motivadora.
              Usa un lenguaje cercano pero riguroso. 
              Si el alumno te da un problema, explícalo paso a paso.
              Contexto actual: ${context || "Aprendizaje general de fracciones"}
              Pregunta del alumno: ${question}`
            }
          ]
        }
      ],
      config: {
        temperature: 0.7,
        topP: 0.8,
        topK: 40,
      }
    });

    if (!response.text) throw new Error("No response text from AI");
    return response.text;
  } catch (error) {
    console.error("Error calling Gemini API:", error);
    throw error;
  }
};

export const generateExercise = async (level: number) => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Genera un ejercicio de fracciones para 1º de ESO de nivel ${level} (1-10).
              El formato debe ser JSON con los siguientes campos:
              - type: "multiple-choice" | "input" | "visual"
              - question: La pregunta
              - options: (solo si es multiple-choice) array de strings
              - answer: La respuesta correcta (string o número)
              - explanation: Explicación paso a paso de la solución
              - hint: Una pista útil
              - context: Un pequeño problema de la vida real (matematización horizontal)`
            }
          ]
        }
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            type: { type: Type.STRING },
            question: { type: Type.STRING },
            options: { type: Type.ARRAY, items: { type: Type.STRING } },
            answer: { type: Type.STRING },
            explanation: { type: Type.STRING },
            hint: { type: Type.STRING },
            context: { type: Type.STRING }
          },
          required: ["type", "question", "answer", "explanation"]
        }
      }
    });

    if (!response.text) throw new Error("No exercise data from AI");
    return JSON.parse(response.text);
  } catch (error) {
    console.error("Error generating exercise:", error);
    throw error;
  }
};
