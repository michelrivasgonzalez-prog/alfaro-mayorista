import { webcrypto } from "node:crypto";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { LocalPinProvider, useLocalPin } from "@/components/local-pin";
import { Button } from "@/components/ui/button";

vi.stubGlobal("crypto", webcrypto);

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});
afterAll(() => vi.unstubAllGlobals());

function PinControls() {
  const { pinEnabled, setPin, lock } = useLocalPin();
  return (
    <div>
      <p>Contenido del negocio</p>
      <p>{pinEnabled ? "PIN activo" : "Sin PIN"}</p>
      <Button onClick={() => void setPin("123456")}>Configurar PIN de prueba</Button>
      <Button onClick={lock}>Bloquear prueba</Button>
    </div>
  );
}

describe("Bloqueo local", () => {
  it("bloquea el contenido, rechaza un PIN incorrecto y desbloquea con el correcto", async () => {
    render(
      <LocalPinProvider userId="geuris-id">
        <PinControls />
      </LocalPinProvider>,
    );

    expect(await screen.findByText("Contenido del negocio")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Configurar PIN de prueba" }));
    expect(await screen.findByText("PIN activo")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Bloquear prueba" }));

    expect(await screen.findByText("Desbloquear AlFaro")).toBeInTheDocument();
    expect(screen.queryByText("Contenido del negocio")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("PIN de seis dígitos"), { target: { value: "654321" } });
    fireEvent.click(screen.getByRole("button", { name: "Desbloquear" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("El PIN no es correcto.");

    fireEvent.change(screen.getByLabelText("PIN de seis dígitos"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Desbloquear" }));
    expect(await screen.findByText("Contenido del negocio")).toBeInTheDocument();
  });
});
