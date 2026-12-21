import {
  CharacterTriggerSkillTrigger,
  getFriends,
  triggerSkillUse,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class WuLieSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    if (ai.Hp <= 1) {
      return undefined;
    }
    const friends = getFriends(room, ai).sort((a, b) => a.Hp - b.Hp);
    return triggerSkillUse(room, ai, skill, {
      targetMode: () => friends,
      minTargets: 1,
      maxTargets: Math.min(2, ai.Hp - 1),
      ignoreCards: true,
    });
  }
}
