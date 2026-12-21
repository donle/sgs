import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  equipCount,
  getFriends,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class ZhiJianSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const friends = getFriends(room, ai).sort((a, b) => equipCount(a) - equipCount(b));
    return activeSkillUse(room, ai, skill, {
      targetMode: () => friends,
      minTargets: 1,
      maxTargets: 1,
      minCardCount: 1,
      maxCards: 1,
    });
  }
}
