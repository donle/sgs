import {
  CharacterTriggerSkillTrigger,
  handCount,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class JuShouSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    if (!ai.isFaceUp() || handCount(ai) <= 3 || ai.Hp <= 2) {
      return triggerInvoke(ai, skill);
    }
    return undefined;
  }
}
