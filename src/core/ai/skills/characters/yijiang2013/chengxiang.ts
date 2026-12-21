import { AiLibrary } from 'core/ai/ai_lib';
import {
  CharacterTriggerSkillTrigger,
  getCardPointValue,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { CardId } from 'core/cards/libs/card_props';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class ChengXiangSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(_room: Room, ai: Player, skill: TriggerSkill) {
    return triggerInvoke(ai, skill);
  }

  onAskForChoosingCardWithConditionsEvent<T extends GameEventIdentifiers.AskForChoosingCardWithConditionsEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const fields = (content.customCardFields || {}) as Record<string, CardId[] | number>;
    const cards = Object.values(fields).reduce<CardId[]>(
      (allCards, value) => (value instanceof Array ? allCards.concat(value) : allCards),
      [],
    );
    if (cards.length === 0) {
      return undefined;
    }
    let best: CardId[] = [];
    let bestValue = -1;
    const subsetCount = 1 << cards.length;
    for (let mask = 1; mask < subsetCount; mask++) {
      let pointSum = 0;
      let valueSum = 0;
      const picked: CardId[] = [];
      for (let i = 0; i < cards.length; i++) {
        if ((mask & (1 << i)) === 0) {
          continue;
        }
        const cardId = cards[i];
        pointSum += getCardPointValue(cardId);
        valueSum += AiLibrary.getCardValueofCard(cardId).value;
        picked.push(cardId);
      }
      if (pointSum <= 13 && valueSum > bestValue) {
        bestValue = valueSum;
        best = picked;
      }
    }
    if (best.length === 0) {
      return undefined;
    }
    return {
      fromId: content.toId,
      selectedCards: best,
    } as ClientEventFinder<T>;
  }
}
