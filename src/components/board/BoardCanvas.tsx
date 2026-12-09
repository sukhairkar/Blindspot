// Loaded lazily and only in the browser: react-chessboard's drag-and-drop needs the DOM.
import { useMemo } from "react";
import { Chessboard, defaultPieces, type Arrow, type PieceRenderObject } from "react-chessboard";

export type BoardCanvasProps = {
  id: string;
  fen: string;
  orientation: "white" | "black";
  arrows: Arrow[];
  squareStyles: Record<string, React.CSSProperties>;
  light: string;
  dark: string;
  pieceFilter: string;
  draggable: boolean;
  canDrag: (pieceType: string) => boolean;
  onDrop: (from: string, to: string | null) => boolean;
  onSquare: (square: string) => void;
};

export default function BoardCanvas(p: BoardCanvasProps) {
  const pieces = useMemo<PieceRenderObject>(() => {
    const out: PieceRenderObject = {};
    for (const [k, render] of Object.entries(defaultPieces)) {
      out[k] = (props) => render({ ...props, svgStyle: { ...props?.svgStyle, filter: p.pieceFilter } });
    }
    return out;
  }, [p.pieceFilter]);

  return (
    <Chessboard
      options={{
        id: p.id,
        position: p.fen,
        boardOrientation: p.orientation,
        pieces,
        arrows: p.arrows,
        allowDrawingArrows: false,
        clearArrowsOnPositionChange: false,
        clearArrowsOnClick: false,
        squareStyles: p.squareStyles,
        lightSquareStyle: { backgroundColor: p.light },
        darkSquareStyle: { backgroundColor: p.dark },
        boardStyle: { borderRadius: 12, overflow: "hidden" },
        dropSquareStyle: { boxShadow: "inset 0 0 0 3px rgba(255,255,255,.75)" },
        lightSquareNotationStyle: { color: p.dark, fontWeight: 700 },
        darkSquareNotationStyle: { color: p.light, fontWeight: 700 },
        animationDurationInMs: 200,
        allowDragging: p.draggable,
        allowDragOffBoard: false,
        canDragPiece: ({ piece }) => p.canDrag(piece.pieceType),
        onPieceDrop: ({ sourceSquare, targetSquare }) => p.onDrop(sourceSquare, targetSquare),
        onSquareClick: ({ square }) => p.onSquare(square),
      }}
    />
  );
}
