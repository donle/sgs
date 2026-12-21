import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getEnemies,
  handCount,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class SanYaoSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const targets = getEnemies(room, ai)
      .filter(player => {
        try {
          return skill.isAvailableTarget(ai.Id, room, player.Id, [], []);
        } catch {
          return false;
        }
      })
      .sort((a, b) => a.Hp - b.Hp || handCount(b) - handCount(a));
    return activeSkillUse(room, ai, skill, {
      targetMode: () => targets,
      minTargets: 1,
      maxTargets: 1,
      minCardCount: 1,
      maxCards: 1,
    });
  }
}
