import {
  CharacterActiveSkillTrigger,
  activeSkillUse,
  getEnemies,
  getHandCards,
  getLowestValueCards,
  handCount,
  hasCardName,
} from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class WuRongSkillTrigger extends CharacterActiveSkillTrigger {
  private readonly pendingTargetByRoom = new WeakMap<Room, string>();

  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const enemies = getEnemies(room, ai)
      .filter(player => handCount(player) > 0)
      .sort((a, b) => a.Hp - b.Hp || handCount(b) - handCount(a));
    const response = activeSkillUse(room, ai, skill, {
      targetMode: () => enemies,
      minTargets: 1,
      maxTargets: 1,
      ignoreCards: true,
    });
    if (response?.toIds?.[0]) {
      this.pendingTargetByRoom.set(room, response.toIds[0]);
    }
    return response;
  }

  onAskForCardEvent<T extends GameEventIdentifiers.AskForCardEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    let responder: Player;
    try {
      responder = room.getPlayerById(content.toId);
    } catch {
      return undefined;
    }
    const handCards = getHandCards(responder);
    if (handCards.length === 0) {
      return undefined;
    }
    const pendingTargetId = this.pendingTargetByRoom.get(room);
    const isTargetResponder = pendingTargetId === responder.Id;
    if (isTargetResponder) {
      const jinkCards = handCards.filter(cardId => {
        try {
          return hasCardName([cardId], 'jink');
        } catch {
          return false;
        }
      });
      if (responder.Hp <= 2 && jinkCards.length > 0) {
        return {
          fromId: content.toId,
          selectedCards: getLowestValueCards(room, jinkCards, 1),
        } as ClientEventFinder<T>;
      }
      const nonJinkCards = handCards.filter(cardId => !jinkCards.includes(cardId));
      const selected = getLowestValueCards(room, nonJinkCards.length > 0 ? nonJinkCards : handCards, 1);
      return { fromId: content.toId, selectedCards: selected } as ClientEventFinder<T>;
    }
    let target: Player | undefined;
    if (pendingTargetId) {
      try {
        target = room.getPlayerById(pendingTargetId);
      } catch {
        target = undefined;
      }
    }
    const slashCards = handCards.filter(cardId => hasCardName([cardId], 'slash'));
    const nonSlashCards = handCards.filter(cardId => !slashCards.includes(cardId));
    const preferSlash =
      slashCards.length > 0 &&
      (nonSlashCards.length === 0 || (target !== undefined && (target.Hp <= 2 || handCount(target) <= 1)));
    const candidates = preferSlash ? slashCards : nonSlashCards.length > 0 ? nonSlashCards : slashCards;
    if (candidates.length === 0) {
      return undefined;
    }
    return {
      fromId: content.toId,
      selectedCards: getLowestValueCards(room, candidates, 1),
    } as ClientEventFinder<T>;
  }
}
