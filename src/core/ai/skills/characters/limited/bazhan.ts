import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getEnemies,
  getFriends,
  getHandCards,
  handCount,
} from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class BaZhanSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    let isYang = false;
    try {
      isYang = ai.getSwitchSkillState(skill.Name, true) === 0;
    } catch {
      isYang = false;
    }
    const candidates = isYang
      ? [...getFriends(room, ai)].sort((a, b) => handCount(a) - handCount(b))
      : [...getEnemies(room, ai)].filter(enemy => handCount(enemy) > 0);
    return activeSkillUse(room, ai, skill, {
      targetMode: () => candidates,
      minTargets: 1,
      maxTargets: 1,
      maxCards: 2,
      cardFilter: cardId => getHandCards(ai).includes(cardId),
    });
  }

  onAskForChoosingOptionsEvent<T extends GameEventIdentifiers.AskForChoosingOptionsEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const options = content.options || [];
    if (options.length === 0) {
      return undefined;
    }
    const chooser = room.getPlayerById(content.toId);
    let isYang = true;
    try {
      isYang = chooser.getSwitchSkillState('bazhan', true) === 0;
    } catch {
      isYang = true;
    }
    const recover = options.find(option => String(option) === 'bazhan:recover');
    const resume = options.find(option => String(option) === 'bazhan:resume');
    const cancel = options.find(option => String(option) === 'cancel');
    const selectedOption = recover || (isYang ? resume : undefined) || cancel || options[0];
    return { fromId: content.toId, selectedOption } as ClientEventFinder<T>;
  }

  onAskForChoosingCardWithConditionsEvent<T extends GameEventIdentifiers.AskForChoosingCardWithConditionsEvent>(
    content: ServerEventFinder<T>,
    _room: Room,
  ): ClientEventFinder<T> | undefined {
    const fields = (content as any).customCardFields || {};
    const handCountValue = Object.values(fields).find(value => typeof value === 'number') as number | undefined;
    const count = handCountValue ?? 0;
    if (count <= 0) {
      return undefined;
    }
    const max = Math.min(2, count);
    return {
      fromId: content.toId,
      selectedCardsIndex: Array.from({ length: max }, (_, index) => index),
    } as ClientEventFinder<T>;
  }
}
