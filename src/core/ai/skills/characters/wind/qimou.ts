import { CharacterActiveSkillTrigger, activeSkillUse } from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class QiMouSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    if (ai.Hp <= 1) {
      return undefined;
    }
    return activeSkillUse(room, ai, skill, { ignoreCards: true, ignoreTargets: true });
  }
}
