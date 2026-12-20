import { Card } from 'core/cards/card';
import { CardChoosingOptions, CardId } from 'core/cards/libs/card_props';
import { Character, CharacterId } from 'core/characters/character';
import { OptionPromptProps } from 'core/event/event.server';
import { Player } from 'core/player/player';
import { PlayerCardsArea } from 'core/player/player_props';
import { GameMode } from 'core/shares/types/room_props';
import { PatchedTranslationObject } from 'core/translations/translation_json_tool';
import { ElectronLoader } from 'electron_loader/electron_loader';

export type CardDisplayDialogDescriptor = {
  type: 'card_display';
  cards: CardId[];
  onConfirm(): void;
  from?: Player;
};

export type CharacterSelectorDialogDescriptor = {
  type: 'character_selector';
  characterIds: CharacterId[];
  selectedCharacters?: CharacterId[];
  onClick?(character: Character): void;
};

export type CardSelectorDialogDescriptor = {
  type: 'card_selector';
  options: CardChoosingOptions | CardId[] | number;
  title?: string;
  isCharacterCard?: boolean;
  onClick?(card: Card | number, fromArea: PlayerCardsArea): void;
  isCardDisabled?(card: Card): boolean;
};

export type CardCategoryDialogDescriptor = {
  type: 'card_category';
  cardNames: string[];
  onClick(cardName: string): void;
};

export type GuanXingDialogDescriptor = {
  type: 'guanxing';
  cards: Card[];
  top: number;
  topStackName: string;
  bottom: number;
  bottomStackName: string;
  onConfirm?(top: Card[], bottom: Card[]): () => void;
  title?: string;
  movable?: boolean;
  topMaxCard?: number;
  topMinCard?: number;
  bottomMaxCard?: number;
  bottomMinCard?: number;
};

export type WuGuFengDengDialogDescriptor = {
  type: 'wugufengdeng';
  cards: CardId[];
  selected: {
    card: CardId;
    playerObjectText?: string;
  }[];
  unselectable?: boolean;
  highlight?: boolean;
  disabled?: boolean;
  onClick?(card: Card): void;
};

export type GameOverDialogDescriptor = {
  type: 'game_over';
  electron: ElectronLoader;
  gameMode: GameMode;
  winners: Player[];
  losers: Player[];
  onBackingToWaitingRoom?(): void;
};

export type RoomDialogDescriptor =
  | CardDisplayDialogDescriptor
  | CharacterSelectorDialogDescriptor
  | CardSelectorDialogDescriptor
  | CardCategoryDialogDescriptor
  | GuanXingDialogDescriptor
  | WuGuFengDengDialogDescriptor
  | GameOverDialogDescriptor;

export type RoomConversationDescriptor = {
  conversation: string | PatchedTranslationObject;
  optionsActionHanlder?: {
    [option: string]: () => void;
  };
  optionPrompt?: OptionPromptProps[];
};
