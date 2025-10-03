import { OpenAIModel } from "@/types/Model";

export const LS_UUID = "user_uuid_v1";

export const DEFAULT_OPENAI_MODEL: OpenAIModel = {
  id: "gpt-3.5-turbo",
  name: "GPT-3.5 Turbo",
  available: true,
};

export const GPT4_MODEL: OpenAIModel = {
  id: "gpt-4",
  name: "GPT-4",
  available: true,
};

export const GPT4_TURBO_MODEL: OpenAIModel = {
  id: "gpt-4-turbo-preview",
  name: "GPT-4 Turbo",
  available: true,
};

export const GPT4_OMNI_MODEL: OpenAIModel = {
  id: "gpt-4o",
  name: "GPT-4o",
  type: "vision",
  available: true,
};

export const DALL_E_MODEL: OpenAIModel = {
  id: "dall-e-3",
  name: "DALL-E 3",
  type: "image",
  available: true,
};

export const AVAILABLE_MODELS = [
  DEFAULT_OPENAI_MODEL,
  GPT4_MODEL,
  GPT4_TURBO_MODEL,
  GPT4_OMNI_MODEL,
  DALL_E_MODEL,
];
