import {
  CharacterTriggerSkillTrigger,
  getEnemies,
  getFriends,
  handCount,
  triggerSkillUse,
} from 'core/ai/skills/characters/common/character_helpers';
import { CardMatcher } from 'core/cards/libs/card_matcher';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class XuanHuoSkillTrigger extends CharacterTriggerSkillTrigger {
  private canAttack(room: Room, from: Player, to: Player): boolean {
    try {
      return (
        from.canUseCardTo(room, new CardMatcher({ generalName: ['slash'] }), to.Id) ||
        from.canUseCardTo(room, new CardMatcher({ generalName: ['duel'] }), to.Id)
      );
    } catch {
      return false;
    }
  }

  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const friends = getFriends(room, ai);
    const enemies = getEnemies(room, ai).sort((a, b) => a.Hp - b.Hp || handCount(a) - handCount(b));
    let bestPair: Player[] | undefined;
    for (const enemy of enemies) {
      for (const friend of friends) {
        if (this.canAttack(room, friend, enemy)) {
          bestPair = [friend, enemy];
          break;
        }
      }
      if (bestPair) {
        break;
      }
    }
    if (!bestPair) {
      return undefined;
    }
    return triggerSkillUse(room, ai, skill, {
      targetMode: () => bestPair!,
      minTargets: 2,
      maxTargets: 2,
      minCardCount: 2,
      maxCards: 2,
    });
  }
}
