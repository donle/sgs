import { CharacterTriggerSkillTrigger, triggerInvoke } from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class BiYueSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(_room: Room, ai: Player, skill: TriggerSkill) {
    return triggerInvoke(ai, skill);
  }
}
