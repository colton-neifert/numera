export const malverakSpeech = { active: false, mouth: 0 };

export function setMalverakSpeech(active: boolean, mouth = 0) {
  malverakSpeech.active = active;
  malverakSpeech.mouth = active ? mouth : 0;
}
