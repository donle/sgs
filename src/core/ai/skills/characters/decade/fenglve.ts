import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getEnemies,
  getLowestValueCards,
  getMaxCardPoint,
  handCount,
} from 'core/ai/skills/characters/common/character_helpers';
import type { CardId } from 'core/cards/libs/card_props';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import { PlayerCardsArea } from 'core/player/player_props';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class FengLveSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    if (getMaxCardPoint(ai) < 8) {
      return undefined;
    }
    const enemies = getEnemies(room, ai)
      .filter(enemy => handCount(enemy) > 0)
      .sort((a, b) => handCount(a) - handCount(b));
    return activeSkillUse(room, ai, skill, {
      targetMode: () => enemies,
      minTargets: 1,
      maxTargets: 1,
      ignoreCards: true,
    });
  }

  onAskForChoosingCardWithConditionsEvent<T extends GameEventIdentifiers.AskForChoosingCardWithConditionsEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const fields = ((content as any).customCardFields || {}) as { [key: string]: CardId[] | number };
    const amount = (content as any).amount;
    const maxAmount = Array.isArray(amount) ? amount[0] : amount || 2;
    const judgeCards = (fields[PlayerCardsArea.JudgeArea] as CardId[] | undefined) || [];
    const otherCards = Object.entries(fields).reduce<CardId[]>((cards, [key, value]) => {
      if (Number(key) === PlayerCardsArea.JudgeArea || !(value instanceof Array)) {
        return cards;
      }
      return cards.concat(value);
    }, []);
    const selected = [
      ...judgeCards.slice(0, maxAmount),
      ...getLowestValueCards(room, otherCards, Math.max(0, maxAmount - judgeCards.length)),
    ].slice(0, maxAmount);
    return { fromId: content.toId, selectedCards: selected } as ClientEventFinder<T>;
  }
}
