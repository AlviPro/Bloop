// Ondine — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Ondine
'use strict'
// Les IA proposées. « domaines » : seuls sites autorisés à s'afficher dans l'île (avec les comptes ci-dessous).
// « couleur » : celle de sa goutte et de son onglet, prise dans la palette de interface.js ; une couleur différente par IA.
exports.COMPTES = ['accounts.google.com', 'appleid.apple.com', 'login.live.com', 'login.microsoftonline.com', 'github.com']
exports.CATALOGUE = [
  { cle: 'muse', nom: 'Muse', par: 'Meta', note: 'Ton agent personnel', couleur: 'bleue', url: 'https://muse.ai/', domaines: ['muse.ai', 'meta.ai', 'meta.com', 'facebook.com', 'instagram.com'] },
  { cle: 'claude', nom: 'Claude', par: 'Anthropic', note: 'Écriture, code et analyse', couleur: 'orange', url: 'https://claude.ai/', domaines: ['claude.ai', 'claude.com', 'anthropic.com'] },
  { cle: 'chatgpt', nom: 'ChatGPT', par: 'OpenAI', note: 'La plus utilisée, polyvalente', couleur: 'grise', url: 'https://chatgpt.com/', domaines: ['chatgpt.com', 'openai.com'] },
  { cle: 'gemini', nom: 'Gemini', par: 'Google', note: 'Compte Google : navigateur conseillé', couleur: 'violette', url: 'https://gemini.google.com/', domaines: ['google.com'] },
  { cle: 'mistral', nom: 'Mistral', par: 'Mistral AI', note: "L'IA française", couleur: 'rouge', url: 'https://chat.mistral.ai/', domaines: ['mistral.ai'] },
  { cle: 'perplexity', nom: 'Perplexity', par: 'Perplexity', note: 'Recherche web avec sources', couleur: 'turquoise', url: 'https://www.perplexity.ai/', domaines: ['perplexity.ai'] },
  { cle: 'copilot', nom: 'Copilot', par: 'Microsoft', note: 'Avec un compte Microsoft', couleur: 'rose', url: 'https://copilot.microsoft.com/', domaines: ['copilot.com', 'microsoft.com', 'live.com', 'microsoftonline.com', 'bing.com'] },
  { cle: 'grok', nom: 'Grok', par: 'xAI', note: "Relié à l'actualité de X", couleur: 'brune', url: 'https://grok.com/', domaines: ['grok.com', 'x.ai', 'x.com'] },
  { cle: 'duck', nom: 'Duck.ai', par: 'DuckDuckGo', note: 'Anonyme, sans compte', couleur: 'jaune', url: 'https://duck.ai/', domaines: ['duck.ai', 'duckduckgo.com'] },
  { cle: 'lumo', nom: 'Lumo', par: 'Proton', note: 'Axée sur la confidentialité', couleur: 'lilas', url: 'https://lumo.proton.me/', domaines: ['proton.me'] },
  { cle: 'qwen', nom: 'Qwen', par: 'Alibaba (Chine)', note: 'Discussion et agents', couleur: 'indigo', url: 'https://chat.qwen.ai/', domaines: ['qwen.ai'] },
  { cle: 'kimi', nom: 'Kimi', par: 'Moonshot (Chine)', note: 'Documents et agents', couleur: 'azur', url: 'https://www.kimi.com/', domaines: ['kimi.com', 'moonshot.cn'] },
  { cle: 'zai', nom: 'Z.ai', par: 'Z.ai (Chine)', note: 'Modèles GLM', couleur: 'anis', url: 'https://chat.z.ai/', domaines: ['z.ai'] },
  { cle: 'poe', nom: 'Poe', par: 'Quora', note: 'Plusieurs IA réunies', couleur: 'prune', url: 'https://poe.com/', domaines: ['poe.com', 'quora.com'] },
  { cle: 'huggingchat', nom: 'HuggingChat', par: 'Hugging Face', note: 'Modèles ouverts', couleur: 'ambre', url: 'https://huggingface.co/chat/', domaines: ['huggingface.co'] },
  { cle: 'metaai', nom: 'Meta AI', par: 'Meta', note: 'Assistant grand public de Meta', couleur: 'marine', url: 'https://www.meta.ai/', domaines: ['meta.ai', 'meta.com', 'facebook.com', 'instagram.com'] }
]
