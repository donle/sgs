import {
  CharacterTriggerSkillTrigger,
  isFriendly,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import { GameEventIdentifiers } from 'core/event/event';
import { EventPacker } from 'core/event/event_packer';
import { Sanguosha } from 'core/game/engine';
import type { Player } from 'core/player/player';
import { PlayerCardsArea } from 'core/player/player_props';
import type { Room } from 'core/room/room';
import { TargetGroupUtil } from 'core/shares/libs/utils/target_group';
import type { TriggerSkill } from 'core/skills/skill';

function findTargetId(ai: Player, onEvent: any): string | undefined {
  if (!onEvent) {
    return undefined;
  }
  const identifier = EventPacker.getIdentifier(onEvent);
  if (identifier === GameEventIdentifiers.CardUseEvent) {
    let cardName = '';
    try {
      cardName = Sanguosha.getCardById(onEvent.cardId).GeneralName;
    } catch {
      return undefined;
    }
    if (cardName === 'slash' && onEvent.targetGroup) {
      return TargetGroupUtil.getRealTargets(onEvent.targetGroup).find(targetId => targetId !== ai.Id);
    }
    const responseTo = onEvent.responseToEvent;
    if (responseTo && EventPacker.getIdentifier(responseTo) === GameEventIdentifiers.CardEffectEvent) {
      return responseTo.fromId;
    }
    return undefined;
  }
  if (identifier === GameEventIdentifiers.CardResponseEvent) {
    const responseTo = onEvent.responseToEvent;
    if (!responseTo || EventPacker.getIdentifier(responseTo) !== GameEventIdentifiers.CardEffectEvent) {
      return undefined;
    }
    try {
      if (Sanguosha.getCardById(responseTo.cardId).GeneralName === 'duel') {
        if (responseTo.fromId === ai.Id) {
          return responseTo.toIds?.[0];
        }
        return responseTo.fromId;
      }
    } catch {
      return responseTo.fromId;
    }
    return responseTo.fromId;
  }
  return undefined;
}

export class ChongZhenSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    const targetId = findTargetId(ai, onEvent);
    if (!targetId || targetId === ai.Id) {
      return undefined;
    }
    if (isFriendly(room, ai, targetId)) {
      return undefined;
    }
    try {
      if (room.getPlayerById(targetId).getCardIds(PlayerCardsArea.HandArea).length === 0) {
        return undefined;
      }
    } catch {
      return undefined;
    }
    return triggerInvoke(ai, skill);
  }
}
