import { CharacterActiveSkillTrigger, activeSkillUse } from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class PaiYiSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    return activeSkillUse(room, ai, skill, {
      targetMode: () => [ai],
      minTargets: 1,
      maxTargets: 1,
      minCardCount: 1,
      maxCards: 1,
    });
  }
}
