import {
  CharacterActiveSkillTrigger,
  activeSkillUseFromParams,
  getEnemies,
  getHandCards,
  sortCardsAsc,
} from 'core/ai/skills/characters/common/character_helpers';
import type { CardId } from 'core/cards/libs/card_props';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { ActiveSkill } from 'core/skills/skill';

export class QingCeSkillTrigger extends CharacterActiveSkillTrigger {
  protected decide(room: Room, ai: Player, skill: ActiveSkill) {
    const outsideCards = Object.values(ai.getOutsideAreaCards()).reduce<CardId[]>(
      (all, cards) => all.concat((cards as CardId[]).filter(card => skill.isAvailableCard(ai.Id, room, card, [], []))),
      [],
    );
    const handCards = sortCardsAsc(room, getHandCards(ai));
    for (const outsideCard of outsideCards) {
      for (const handCard of handCards) {
        try {
          if (
            !skill.isAvailableCard(ai.Id, room, handCard, [outsideCard], []) ||
            !skill.cardFilter(room, ai, [outsideCard, handCard], [])
          ) {
            continue;
          }
          for (const enemy of getEnemies(room, ai)) {
            if (
              skill.isAvailableTarget(ai.Id, room, enemy.Id, [outsideCard, handCard], []) &&
              skill.targetFilter(room, ai, [enemy.Id], [outsideCard, handCard]) &&
              skill.cardFilter(room, ai, [outsideCard, handCard], [enemy.Id])
            ) {
              return activeSkillUseFromParams(ai, skill, {
                cardIds: [outsideCard, handCard],
                toIds: [enemy.Id],
              });
            }
          }
        } catch {
          // try next combination
        }
      }
    }
    return undefined;
  }
}
