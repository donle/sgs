import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getCardSuit,
  getEnemies,
  getHandCards,
  handCount,
} from 'core/ai/skills/characters/common/character_helpers';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class PoXiSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const suits = new Set(
      getHandCards(ai).map(cardId => {
        try {
          return getCardSuit(cardId);
        } catch {
          return -1;
        }
      }),
    );
    if (!(suits.size >= 4 || (ai.isInjured() && suits.size >= 3))) {
      return undefined;
    }
    const enemies = getEnemies(room, ai)
      .filter(enemy => handCount(enemy) > 0)
      .sort((a, b) => handCount(b) - handCount(a));
    return activeSkillUse(room, ai, skill, {
      targetMode: () => enemies,
      minTargets: 1,
      maxTargets: 1,
      ignoreCards: true,
    });
  }
}
