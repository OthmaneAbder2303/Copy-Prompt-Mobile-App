export interface Persona {
  id: string;
  name: string;
  prompt_system: string;
  icon: string;
  color: string;
  is_active: boolean;
}

export interface PromptHistory {
  id: string;
  original_text: string;
  enhanced_text: string;
  persona_id: string;
  created_at: string;
}

export const mockPersonas: Persona[] = [
  { id: '1', name: 'Professionnel', prompt_system: 'Rends ce texte formel', icon: 'briefcase', color: '#007AFF', is_active: true },
  { id: '2', name: 'Amical', prompt_system: 'Rends ce texte chaleureux', icon: 'heart', color: '#34C759', is_active: true },
  { id: '3', name: 'Créatif', prompt_system: 'Ajoute des émojis et du style', icon: 'wand', color: '#AF52DE', is_active: true },
];

export const mockHistory: PromptHistory[] = [
  {
    id: '101',
    original_text: 'slt je suis en retard',
    enhanced_text: 'Bonjour, je vous prie de m’excuser pour ce retard indépendant de ma volonté.',
    persona_id: '1',
    created_at: '2026-05-21T10:00:00Z'
  },
];