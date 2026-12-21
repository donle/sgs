import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getEnemies,
  handCount,
} from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class WeiMengSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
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
    const amount = (content as any).amount;
    const maxAmount = Array.isArray(amount) ? amount[1] : amount || 1;
    const max = Math.min(count, maxAmount);
    return {
      fromId: content.toId,
      selectedCardsIndex: Array.from({ length: max }, (_, index) => index),
    } as ClientEventFinder<T>;
  }
}
