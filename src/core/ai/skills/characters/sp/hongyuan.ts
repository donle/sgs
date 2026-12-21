import {
  CharacterTriggerSkillTrigger,
  getFriends,
  handCount,
  triggerSkillUse,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class HongYuanSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const friends = getFriends(room, ai).sort((a, b) => handCount(a) - handCount(b));
    if (friends.length === 0) {
      return undefined;
    }
    return triggerSkillUse(room, ai, skill, {
      targetMode: () => friends,
      minTargets: 1,
      maxTargets: Math.min(2, friends.length),
      ignoreCards: true,
    });
  }
}
