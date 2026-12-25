import { describe, expect, it } from "vitest";
import { formErrors, leadFormInput, localMobile, toInput, validate, type Values } from "@/features/lead/form-schema";

const blank: Values = {
  name: "",
  phone: "",
  email: "",
  projectId: "",
  stage: "new",
  source: "meta_ad",
  assignedTo: "user-owner",
  qualified: "0",
  temperature: "warm",
  propertyType: "",
  sizeValue: "",
  sizeUnit: "sq_yd",
  purpose: "",
  budgetMinLakh: "",
  budgetMaxLakh: "",
  otherRequirements: "",
};
const ok: Values = { ...blank, name: "Test Lead", phone: "300 1112223", projectId: "proj-cc3" };

describe("lead form", () => {
  it("needs only name, mobile and project, with the design's copy", () => {
    expect(validate(blank, true)).toEqual({
      name: "Enter the lead's name",
      phone: "Enter a mobile number",
      project: "Choose the project the lead is asking about",
    });
    expect(validate(ok, false)).toEqual({});
  });

  it("checks the mobile format, email and size together, and the budget order", () => {
    expect(validate({ ...ok, phone: "0345 555", email: "nope", sizeValue: "abc" }, true)).toEqual({
      phone: "Enter a mobile number like 300 1234567",
      email: "Enter an email like name@mail.com, or leave it empty",
      size: "Enter the size as a number, e.g. 120",
    });
    expect(validate({ ...ok, budgetMinLakh: "120", budgetMaxLakh: "80" }, true)).toEqual({ budget: "The maximum is less than the minimum" });
    expect(validate({ ...ok, budgetMinLakh: "eighty" }, true)).toEqual({ budget: "Enter amounts as numbers in lakh, e.g. 80" });
  });

  it("sends defaults and drops the assignee for agents", () => {
    const input = leadFormInput.parse(toInput(ok, false));
    expect(input).toMatchObject({ qualified: false, temperature: "warm", stage: "new", assignedTo: undefined, propertyType: undefined });
    expect(leadFormInput.parse(toInput({ ...ok, qualified: "1", budgetMinLakh: "80" }, true))).toMatchObject({ qualified: true, assignedTo: "user-owner", budgetMinLakh: 80 });
  });

  it("maps server field errors onto form fields and formats the mobile", () => {
    expect(formErrors({ projectId: "a", budgetMaxLakh: "b", budgetMinLakh: "c", unknown: "x" })).toEqual({ project: "a", budget: "b" });
    expect(localMobile("0345 555 0163")).toBe("345 5550163");
    expect(localMobile("+92 300 1234567")).toBe("300 1234567");
    expect(localMobile("12")).toBe("12");
  });
});
